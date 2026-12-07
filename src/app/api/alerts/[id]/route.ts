import { NextRequest } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { alerts } from "@/db/schema";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/guards";

const patchSchema = z.object({ isRead: z.boolean() });
type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const { id } = await params;
    const body = await parseJson(req, patchSchema);
    const db = getDb();
    const [row] = await db
      .select({ id: alerts.id })
      .from(alerts)
      .where(and(eq(alerts.id, id), eq(alerts.userId, auth.session.user.id)))
      .limit(1);
    if (!row) return fail("Alert not found", 404);
    await db.update(alerts).set({ isRead: body.isRead }).where(eq(alerts.id, id));
    return ok({ id, isRead: body.isRead });
  } catch (err) {
    return handleApiError(err);
  }
}
