import { NextRequest } from "next/server";
import { z } from "zod";
import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { priceHistory, productSources, products, watchlistItems, watchlists } from "@/db/schema";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/guards";
import { createId } from "@/lib/id";
import { canAddProduct } from "@/lib/entitlements";
import { resolveProvider } from "@/lib/monitoring/providers";

const createSchema = z.object({
  title: z.string().min(1).max(300),
  url: z.string().max(2000).optional().nullable(),
  brand: z.string().max(120).optional().nullable(),
  category: z.string().max(120).optional().nullable(),
  imageUrl: z.string().max(2000).optional().nullable(),
  currentPrice: z.union([z.number(), z.string()]).optional().nullable(),
  currency: z.string().max(8).optional().default("USD"),
  availability: z.enum(["in_stock", "out_of_stock", "unknown", "preorder", "discontinued"]).optional().default("unknown"),
  source: z.enum(["MANUAL", "DEMO", "JSON_ENDPOINT", "RETAILER_API"]).optional().default("MANUAL"),
  notes: z.string().max(500).optional().nullable(),
  desiredPrice: z.union([z.number(), z.string()]).optional().nullable(),
  priority: z.number().int().min(0).max(10).optional().default(0),
  notifyOnPriceDrop: z.boolean().optional().default(true),
  notifyOnRestock: z.boolean().optional().default(true),
  /** Demo-only deterministic fixture script. Ignored for live providers. */
  demoScript: z
    .array(z.object({ price: z.number(), availability: z.string().optional() }))
    .max(50)
    .optional()
    .nullable(),
});

type Ctx = { params: Promise<{ id: string }> };

function numberOrNull(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const { id } = await params;
    const db = getDb();
    const [wl] = await db
      .select()
      .from(watchlists)
      .where(and(eq(watchlists.id, id), eq(watchlists.userId, auth.session.user.id)))
      .limit(1);
    if (!wl) return fail("Watchlist not found", 404);

    const rows = await db
      .select({ item: watchlistItems, product: products })
      .from(watchlistItems)
      .innerJoin(products, eq(watchlistItems.productId, products.id))
      .where(eq(watchlistItems.watchlistId, id))
      .orderBy(watchlistItems.priority, watchlistItems.createdAt);

    return ok({ items: rows.map((r) => ({ ...r.item, product: r.product })) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const { id } = await params;
    const body = await parseJson(req, createSchema);
    const db = getDb();
    const userId = auth.session.user.id;
    const now = new Date();

    const [wl] = await db
      .select()
      .from(watchlists)
      .where(and(eq(watchlists.id, id), eq(watchlists.userId, userId)))
      .limit(1);
    if (!wl) return fail("Watchlist not found", 404);

    // Plan limits: count distinct tracked products for this user.
    const [tracked] = await db
      .select({ c: count() })
      .from(watchlistItems)
      .where(eq(watchlistItems.userId, userId));
    const allowed = await canAddProduct(userId, tracked?.c ?? 0);
    if (!allowed) return fail("Product tracking limit reached for your plan", 403, { code: "ENTITLEMENT_LIMIT" });

    const url = body.url?.trim() || null;

    // Duplicate prevention (URL first, then title+brand fallback).
    if (url) {
      const [dup] = await db
        .select({ id: watchlistItems.id })
        .from(watchlistItems)
        .innerJoin(products, eq(watchlistItems.productId, products.id))
        .where(and(eq(watchlistItems.userId, userId), eq(products.canonicalUrl, url)))
        .limit(1);
      if (dup) return fail("You are already tracking this product", 409, { code: "DUPLICATE_TRACKING" });
    }

    let [product] = url
      ? await db.select().from(products).where(eq(products.canonicalUrl, url)).limit(1)
      : [];

    if (!product) {
      const productId = createId("prod");
      await db.insert(products).values({
        id: productId,
        createdBy: userId,
        title: body.title,
        brand: body.brand ?? null,
        category: body.category ?? null,
        imageUrl: body.imageUrl ?? null,
        canonicalUrl: url,
        currency: body.currency ?? "USD",
        currentPrice: numberOrNull(body.currentPrice),
        availabilityStatus: body.availability,
        isActive: true,
        isMonitored: true,
        createdAt: now,
        updatedAt: now,
      });
      [product] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
    }

    // Duplicate prevention: the same product may not be tracked twice by one user.
    const [existingItem] = await db
      .select({ id: watchlistItems.id })
      .from(watchlistItems)
      .where(and(eq(watchlistItems.userId, userId), eq(watchlistItems.productId, product.id)))
      .limit(1);
    if (existingItem) return fail("You are already tracking this product", 409, { code: "DUPLICATE_TRACKING" });

    const sourceType = body.source ?? "MANUAL";
    const syntheticUrl = url ?? `manual://${product.id}`;
    const provider = resolveProvider({ sourceType, sourceUrl: syntheticUrl, providerId: undefined });

    const [existingSource] = await db
      .select({ id: productSources.id })
      .from(productSources)
      .where(and(eq(productSources.productId, product.id), eq(productSources.sourceUrl, syntheticUrl)))
      .limit(1);

    let observationSourceId: string | null = existingSource?.id ?? null;

    if (!existingSource) {
      const newSourceId = createId("psrc");
      observationSourceId = newSourceId;
      await db.insert(productSources).values({
        id: newSourceId,
        productId: product.id,
        retailerId: null,
        sourceUrl: syntheticUrl,
        externalProductId: null,
        sourceType,
        providerId: provider.id,
        isEnabled: true,
        failureCount: 0,
        lastCheckedAt: null,
        lastSuccessAt: null,
        lastError: null,
        metadataJson: body.demoScript ? JSON.stringify({ demoScript: body.demoScript }) : null,
        createdAt: now,
        updatedAt: now,
      });
    }

    const itemId = createId("wli");
    await db.insert(watchlistItems).values({
      id: itemId,
      watchlistId: id,
      productId: product.id,
      userId,
      notes: body.notes ?? null,
      priority: body.priority ?? 0,
      desiredPrice: numberOrNull(body.desiredPrice),
      notifyOnAnyDrop: body.notifyOnPriceDrop ?? true,
      notifyOnPriceDrop: body.notifyOnPriceDrop ?? true,
      notifyOnRestock: body.notifyOnRestock ?? true,
      isPaused: false,
      createdAt: now,
    });

    const [item] = await db.select().from(watchlistItems).where(eq(watchlistItems.id, itemId)).limit(1);

    // Seed an initial observation so charts have a real data point at add time.
    if (product.currentPrice !== null && product.currentPrice !== undefined) {
      const [obs] = await db.select({ id: priceHistory.id }).from(priceHistory).where(eq(priceHistory.productId, product.id)).limit(1);
      if (!obs) {
        await db.insert(priceHistory).values({
          id: createId("obs"),
          productId: product.id,
          sourceId: observationSourceId,
          price: product.currentPrice,
          currency: product.currency,
          availabilityStatus: product.availabilityStatus,
          rawPayloadJson: JSON.stringify({ seeded: true }),
          observedAt: now,
        });
      }
    }

    return ok({ item: { ...item, product } }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
