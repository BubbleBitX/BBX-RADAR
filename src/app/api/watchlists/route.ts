import { NextRequest } from "next/server";
import { z } from "zod";
import { count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { watchlists } from "@/db/schema";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/guards";
import { createId } from "@/lib/id";
import { canCreateWatchlist } from "@/lib/entitlements";

const createSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional().nullable(),
});

export async function GET() {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const db = getDb();
    const rows = await db
      .select()
      .from(watchlists)
      .where(eq(watchlists.userId, auth.session.user.id))
      .orderBy(desc(watchlists.isDefault), desc(watchlists.createdAt));
    return ok({ watchlists: rows });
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

    const current = await db
      .select({ c: count() })
      .from(watchlists)
      .where(eq(watchlists.userId, auth.session.user.id))
      .then((r) => r?.[0]?.c ?? 0);

    const allowed = await canCreateWatchlist(auth.session.user.id, current);
    if (!allowed) return fail("Watchlist limit reached for your plan", 403, { code: "ENTITLEMENT_LIMIT" });

    const id = createId("wl");
    const isFirst = current === 0;
    await db.insert(watchlists).values({
      id,
      userId: auth.session.user.id,
      name: body.name,
      description: body.description ?? null,
      isDefault: isFirst,
      createdAt: now,
      updatedAt: now,
    });

    const [row] = await db.select().from(watchlists).where(eq(watchlists.id, id)).limit(1);
    return ok({ watchlist: row }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
