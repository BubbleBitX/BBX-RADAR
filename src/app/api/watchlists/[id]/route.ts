import { NextRequest } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { watchlists } from "@/db/schema";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/guards";

const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(500).optional().nullable(),
  isDefault: z.boolean().optional(),
});

type Ctx = { params: Promise<{ id: string }> };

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
    return ok({ watchlist: wl });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const { id } = await params;
    const body = await parseJson(req, patchSchema);
    const db = getDb();
    const [wl] = await db
      .select()
      .from(watchlists)
      .where(and(eq(watchlists.id, id), eq(watchlists.userId, auth.session.user.id)))
      .limit(1);
    if (!wl) return fail("Watchlist not found", 404);

    const now = new Date();
    if (body.isDefault === true) {
      await db.transaction(async (tx) => {
        await tx.update(watchlists).set({ isDefault: false, updatedAt: now }).where(eq(watchlists.userId, auth.session.user.id));
        await tx.update(watchlists).set({ isDefault: true, updatedAt: now }).where(eq(watchlists.id, id));
      });
    } else {
      const patch: Record<string, unknown> = { updatedAt: now };
      if (body.name !== undefined) patch.name = body.name;
      if (body.description !== undefined) patch.description = body.description;
      if (body.isDefault === false) patch.isDefault = false;
      await db.update(watchlists).set(patch).where(eq(watchlists.id, id));
    }

    const [updated] = await db.select().from(watchlists).where(eq(watchlists.id, id)).limit(1);
    return ok({ watchlist: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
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

    await db.delete(watchlists).where(eq(watchlists.id, id));

    if (wl.isDefault) {
      const [next] = await db
        .select({ id: watchlists.id })
        .from(watchlists)
        .where(eq(watchlists.userId, auth.session.user.id))
        .limit(1);
      if (next) {
        await db.update(watchlists).set({ isDefault: true, updatedAt: new Date() }).where(eq(watchlists.id, next.id));
      }
    }

    return ok({ deleted: id });
  } catch (err) {
    return handleApiError(err);
  }
}
