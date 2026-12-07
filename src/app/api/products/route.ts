import { NextRequest } from "next/server";
import { z } from "zod";
import { count, desc, eq, inArray, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { priceHistory, productSources, products, watchlistItems } from "@/db/schema";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { createId } from "@/lib/id";
import { requireUser } from "@/lib/guards";
import { canAddProduct } from "@/lib/entitlements";
import { resolveProvider } from "@/lib/monitoring/providers";

const createSchema = z.object({
  title: z.string().min(1).max(500),
  url: z.string().max(2000).optional().nullable(),
  brand: z.string().max(200).optional().nullable(),
  category: z.string().max(200).optional().nullable(),
  imageUrl: z.string().max(2000).optional().nullable(),
  currentPrice: z.number().nonnegative().optional().nullable(),
  msrp: z.number().nonnegative().optional().nullable(),
  currency: z.string().max(10).optional().default("USD"),
  availability: z.enum(["in_stock", "out_of_stock", "unknown", "preorder", "discontinued"]).optional().default("unknown"),
  source: z.enum(["MANUAL", "DEMO", "JSON_ENDPOINT"]).optional().default("MANUAL"),
  notes: z.string().max(2000).optional().nullable(),
  monitor: z.boolean().optional().default(true),
});

export async function GET() {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const db = getDb();
    const owned = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.createdBy, auth.session.user.id));
    const tracked = await db
      .select({ id: watchlistItems.productId })
      .from(watchlistItems)
      .where(eq(watchlistItems.userId, auth.session.user.id));
    const ids = Array.from(new Set([...owned.map((o) => o.id), ...tracked.map((t) => t.id)]));
    if (ids.length === 0) return ok({ products: [] });
    const rows = await db
      .select()
      .from(products)
      .where(inArray(products.id, ids))
      .orderBy(desc(products.updatedAt))
      .limit(200);
    return ok({ products: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const body = await parseJson(req, createSchema);
    const db = getDb();
    const now = new Date();
    const userId = auth.session.user.id;

    const [tracked] = await db
      .select({ c: count() })
      .from(watchlistItems)
      .where(eq(watchlistItems.userId, userId));
    const allowed = await canAddProduct(userId, tracked?.c ?? 0);
    if (!allowed) return fail("Product tracking limit reached for your plan", 403, { code: "ENTITLEMENT_LIMIT" });

    if (body.url) {
      const [dup] = await db
        .select({ id: watchlistItems.id })
        .from(watchlistItems)
        .innerJoin(products, eq(watchlistItems.productId, products.id))
        .where(or(eq(watchlistItems.userId, userId), eq(products.canonicalUrl, body.url)));
      if (dup) return fail("Product already tracked", 409);
    }

    const id = createId("prod");
    await db.insert(products).values({
      id,
      createdBy: userId,
      title: body.title,
      brand: body.brand ?? null,
      category: body.category ?? null,
      imageUrl: body.imageUrl ?? null,
      canonicalUrl: body.url ?? null,
      currency: body.currency ?? "USD",
      msrpPrice: body.msrp ?? null,
      currentPrice: body.currentPrice ?? null,
      availabilityStatus: body.availability ?? "unknown",
      isActive: true,
      isMonitored: body.monitor ?? true,
      metadataJson: JSON.stringify({ createdVia: "api", notes: body.notes ?? null }),
      createdAt: now,
      updatedAt: now,
    });

    const sourceUrl = body.url ?? `manual://${id}`;
    const provider = resolveProvider({ sourceType: body.source, sourceUrl });
    const sourceId = createId("psrc");
    await db.insert(productSources).values({
      id: sourceId,
      productId: id,
      retailerId: null,
      sourceType: body.source ?? "MANUAL",
      providerId: provider.id,
      sourceUrl,
      externalProductId: null,
      isEnabled: true,
      failureCount: 0,
      metadataJson: null,
      createdAt: now,
      updatedAt: now,
    });

    if (body.currentPrice != null) {
      await db.insert(priceHistory).values({
        id: createId("obs"),
        productId: id,
        sourceId,
        price: body.currentPrice,
        currency: body.currency ?? "USD",
        availabilityStatus: body.availability ?? "unknown",
        rawPayloadJson: JSON.stringify({ manual: true }),
        observedAt: now,
      });
    }

    const [row] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    return ok({ product: row }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
