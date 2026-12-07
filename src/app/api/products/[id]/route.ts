import { NextRequest } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { alertRules, alerts, priceHistory, productSources, products, watchlistItems, watchlists } from "@/db/schema";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/guards";
import { createId } from "@/lib/id";
import { createAlertIfNew, evaluateRule, alertTypeFor, parseChannels } from "@/lib/alerts/engine";

const patchSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  url: z.string().max(2000).optional().nullable(),
  brand: z.string().max(200).optional().nullable(),
  category: z.string().max(200).optional().nullable(),
  imageUrl: z.string().max(2000).optional().nullable(),
  currentPrice: z.number().nonnegative().optional().nullable(),
  msrp: z.number().nonnegative().optional().nullable(),
  currency: z.string().max(10).optional(),
  availability: z.enum(["in_stock", "out_of_stock", "unknown", "preorder", "discontinued"]).optional(),
  isActive: z.boolean().optional(),
  isMonitored: z.boolean().optional(),
  notes: z.string().max(2000).optional().nullable(),
});

type Ctx = { params: Promise<{ id: string }> };

function safeMeta(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function loadOwnedProduct(id: string, userId: string) {
  const db = getDb();
  const [product] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, id), eq(products.createdBy, userId)))
    .limit(1);
  return product ?? null;
}

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const { id } = await ctx.params;
    const db = getDb();
    const userId = auth.session.user.id;

    const [product] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!product) return fail("Product not found", 404);

    const memberships = await db
      .select({ item: watchlistItems, watchlist: watchlists })
      .from(watchlistItems)
      .innerJoin(watchlists, eq(watchlistItems.watchlistId, watchlists.id))
      .where(and(eq(watchlistItems.productId, id), eq(watchlists.userId, userId)));

    if (product.createdBy !== userId && memberships.length === 0) {
      return fail("Product not found", 404);
    }

    const [sources, history, rules, recentAlerts] = await Promise.all([
      db.select().from(productSources).where(eq(productSources.productId, id)).orderBy(desc(productSources.createdAt)),
      db.select().from(priceHistory).where(eq(priceHistory.productId, id)).orderBy(desc(priceHistory.observedAt)).limit(100),
      db
        .select()
        .from(alertRules)
        .where(and(eq(alertRules.productId, id), eq(alertRules.userId, userId)))
        .orderBy(desc(alertRules.createdAt)),
      db
        .select()
        .from(alerts)
        .where(and(eq(alerts.productId, id), eq(alerts.userId, userId)))
        .orderBy(desc(alerts.createdAt))
        .limit(20),
    ]);

    return ok({
      product,
      sources,
      history,
      alertRules: rules,
      watchlists: memberships.map((m) => ({
        ...m.item,
        watchlistName: m.watchlist.name,
        watchlistId: m.watchlist.id,
      })),
      alerts: recentAlerts,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const { id } = await ctx.params;
    const body = await parseJson(req, patchSchema);
    const db = getDb();
    const userId = auth.session.user.id;

    const existing = await loadOwnedProduct(id, userId);
    if (!existing) return fail("Product not found", 404);

    const now = new Date();
    const patch: Record<string, unknown> = { updatedAt: now };
    if (body.title !== undefined) patch.title = body.title;
    if (body.url !== undefined) patch.canonicalUrl = body.url;
    if (body.brand !== undefined) patch.brand = body.brand;
    if (body.category !== undefined) patch.category = body.category;
    if (body.imageUrl !== undefined) patch.imageUrl = body.imageUrl;
    if (body.msrp !== undefined) patch.msrpPrice = body.msrp;
    if (body.currency !== undefined) patch.currency = body.currency;
    if (body.availability !== undefined) patch.availabilityStatus = body.availability;
    if (body.isActive !== undefined) patch.isActive = body.isActive;
    if (body.isMonitored !== undefined) patch.isMonitored = body.isMonitored;
    if (body.currentPrice !== undefined) patch.currentPrice = body.currentPrice;
    if (body.notes !== undefined) patch.metadataJson = JSON.stringify({ ...safeMeta(existing.metadataJson), notes: body.notes });

    const prevPrice = existing.currentPrice;
    const prevAvail = existing.availabilityStatus;
    const priceChanged = body.currentPrice !== undefined && body.currentPrice !== prevPrice;
    const availChanged = body.availability !== undefined && body.availability !== prevAvail;

    await db.update(products).set(patch).where(eq(products.id, id));

    let alertsFired = 0;
    if (priceChanged || availChanged) {
      const [src] = await db.select().from(productSources).where(eq(productSources.productId, id)).limit(1);
      const nextPrice = body.currentPrice !== undefined ? body.currentPrice : prevPrice;
      const nextAvail = body.availability ?? prevAvail;

      if (nextPrice !== null) {
        await db.insert(priceHistory).values({
          id: createId("obs"),
          productId: id,
          sourceId: src?.id ?? null,
          price: nextPrice,
          currency: body.currency ?? existing.currency,
          availabilityStatus: nextAvail,
          rawPayloadJson: JSON.stringify({ manual: true, updatedBy: userId }),
          observedAt: now,
        });
        await db.update(products).set({ lastCheckedAt: now, lastChangeAt: now }).where(eq(products.id, id));
      }

      const rules = await db
        .select()
        .from(alertRules)
        .where(and(eq(alertRules.productId, id), eq(alertRules.userId, userId), eq(alertRules.isActive, true)));

      for (const rule of rules) {
        const evaluated = evaluateRule(rule, {
          productId: id,
          previous: { price: prevPrice, availabilityStatus: prevAvail },
          current: { price: nextPrice ?? prevPrice ?? 0, availabilityStatus: nextAvail },
        });
        if (!evaluated.triggered) continue;
        const created = await createAlertIfNew({
          userId,
          productId: id,
          ruleId: rule.id,
          type: alertTypeFor(rule.ruleType),
          title: `${existing.title} price update`
            .replace("price update", alertTypeFor(rule.ruleType) === "RESTOCK" ? "is back in stock" : "matched your alert rule"),
          message: evaluated.reason,
          payload: { previousPrice: prevPrice, currentPrice: nextPrice, previousAvailability: prevAvail, currentAvailability: nextAvail, manual: true },
          channels: parseChannels(rule.channels),
          cooldownMinutes: rule.cooldownMinutes ?? 60,
          now,
        });
        if (created) {
          alertsFired += 1;
          await db.update(alertRules).set({ lastTriggeredAt: now }).where(eq(alertRules.id, rule.id));
        }
      }
    }

    const [row] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    return ok({ product: row, alertsFired });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const { id } = await ctx.params;
    const existing = await loadOwnedProduct(id, auth.session.user.id);
    if (!existing) return fail("Product not found", 404);
    const db = getDb();
    await db.delete(products).where(eq(products.id, id));
    return ok({ deleted: id });
  } catch (err) {
    return handleApiError(err);
  }
}
