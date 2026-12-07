import { NextRequest } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { alertRules } from "@/db/schema";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/guards";

const patchSchema = z.object({
  threshold: z.union([z.number(), z.string()]).optional().nullable(),
  channels: z.union([z.array(z.string()), z.string()]).optional(),
  isActive: z.boolean().optional(),
  cooldownMinutes: z.number().int().min(0).max(10080).optional(),
});

type Ctx = { params: Promise<{ id: string }> };

function channelsToCsv(v: string[] | string): string {
  const list = Array.isArray(v) ? v : v.split(",");
  const cleaned = list.map((c) => c.trim().toLowerCase()).filter(Boolean);
  return cleaned.length ? Array.from(new Set(cleaned)).join(",") : "in_app";
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const { id } = await params;
    const body = await parseJson(req, patchSchema);
    const db = getDb();

    const [rule] = await db
      .select()
      .from(alertRules)
      .where(and(eq(alertRules.id, id), eq(alertRules.userId, auth.session.user.id)))
      .limit(1);
    if (!rule) return fail("Alert rule not found", 404);

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (body.threshold !== undefined) {
      patch.threshold = body.threshold === null ? null : String(body.threshold);
    }
    if (body.channels !== undefined) patch.channels = channelsToCsv(body.channels);
    if (body.isActive !== undefined) patch.isActive = body.isActive;
    if (body.cooldownMinutes !== undefined) patch.cooldownMinutes = body.cooldownMinutes;

    await db.update(alertRules).set(patch).where(eq(alertRules.id, id));
    const [updated] = await db.select().from(alertRules).where(eq(alertRules.id, id)).limit(1);
    return ok({ rule: updated });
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
    const [rule] = await db
      .select()
      .from(alertRules)
      .where(and(eq(alertRules.id, id), eq(alertRules.userId, auth.session.user.id)))
      .limit(1);
    if (!rule) return fail("Alert rule not found", 404);
    await db.delete(alertRules).where(eq(alertRules.id, id));
    return ok({ deleted: id });
  } catch (err) {
    return handleApiError(err);
  }
}
