import { NextRequest } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { watchlistItems, watchlists } from "@/db/schema";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/guards";

const patchSchema = z.object({
  watchlistId: z.string().min(1).optional(),
  notes: z.string().max(500).optional().nullable(),
  desiredPrice: z.union([z.number(), z.string()]).optional().nullable(),
  priority: z.number().int().min(0).max(10).optional(),
  notifyOnPriceDrop: z.boolean().optional(),
  notifyOnRestock: z.boolean().optional(),
  isPaused: z.boolean().optional(),
});

type Ctx = { params: Promise<{ id: string; itemId: string }> };

function numberOrNull(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const { id, itemId } = await params;
    const body = await parseJson(req, patchSchema);
    const db = getDb();
    const userId = auth.session.user.id;

    const [item] = await db
      .select()
      .from(watchlistItems)
      .where(and(eq(watchlistItems.id, itemId), eq(watchlistItems.userId, userId)))
      .limit(1);
    if (!item || item.watchlistId !== id) return fail("Tracked product not found", 404);

    const patch: Record<string, unknown> = {};

    if (body.watchlistId && body.watchlistId !== item.watchlistId) {
      const [target] = await db
        .select()
        .from(watchlists)
        .where(and(eq(watchlists.id, body.watchlistId), eq(watchlists.userId, userId)))
        .limit(1);
      if (!target) return fail("Target watchlist not found", 404);

      const [clash] = await db
        .select({ id: watchlistItems.id })
        .from(watchlistItems)
        .where(and(eq(watchlistItems.watchlistId, body.watchlistId), eq(watchlistItems.productId, item.productId)))
        .limit(1);
      if (clash) return fail("Product is already in that watchlist", 409);
      patch.watchlistId = body.watchlistId;
    }

    if (body.notes !== undefined) patch.notes = body.notes;
    if (body.desiredPrice !== undefined) patch.desiredPrice = numberOrNull(body.desiredPrice);
    if (body.priority !== undefined) patch.priority = body.priority;
    if (body.notifyOnPriceDrop !== undefined) {
      patch.notifyOnPriceDrop = body.notifyOnPriceDrop;
      patch.notifyOnAnyDrop = body.notifyOnPriceDrop;
    }
    if (body.notifyOnRestock !== undefined) patch.notifyOnRestock = body.notifyOnRestock;
    if (body.isPaused !== undefined) patch.isPaused = body.isPaused;

    if (Object.keys(patch).length === 0) return ok({ item });

    await db.update(watchlistItems).set(patch).where(eq(watchlistItems.id, itemId));
    const [updated] = await db.select().from(watchlistItems).where(eq(watchlistItems.id, itemId)).limit(1);
    return ok({ item: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const { id, itemId } = await params;
    const db = getDb();
    const [item] = await db
      .select()
      .from(watchlistItems)
      .where(and(eq(watchlistItems.id, itemId), eq(watchlistItems.userId, auth.session.user.id)))
      .limit(1);
    if (!item || item.watchlistId !== id) return fail("Tracked product not found", 404);
    await db.delete(watchlistItems).where(eq(watchlistItems.id, itemId));
    return ok({ deleted: itemId });
  } catch (err) {
    return handleApiError(err);
  }
}
