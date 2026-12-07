import { NextRequest } from "next/server";
import { z } from "zod";
import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { alertRules, watchlistItems } from "@/db/schema";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/guards";
import { createId } from "@/lib/id";
import { canCreateAlertRule } from "@/lib/entitlements";
import { canonicalRuleType } from "@/lib/alerts/engine";

const RULE_TYPES = [
  "price_below",
  "price_drop_pct",
  "back_in_stock",
  "restock",
  "availability",
  "any_price_drop",
  "PRICE_BELOW_THRESHOLD",
  "PERCENT_DROP",
] as const;

const createSchema = z.object({
  ruleType: z.enum(RULE_TYPES),
  threshold: z.union([z.number(), z.string()]).optional().nullable(),
  channels: z.union([z.array(z.string()), z.string()]).optional().default("in_app"),
  productId: z.string().min(1),
  watchlistId: z.string().optional().nullable(),
  cooldownMinutes: z.number().int().min(0).max(10080).optional().default(60),
});

function channelsToCsv(v: string[] | string): string {
  const list = Array.isArray(v) ? v : v.split(",");
  const cleaned = list.map((c) => c.trim().toLowerCase()).filter(Boolean);
  return cleaned.length ? Array.from(new Set(cleaned)).join(",") : "in_app";
}

export async function GET() {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const db = getDb();
    const rows = await db
      .select()
      .from(alertRules)
      .where(eq(alertRules.userId, auth.session.user.id))
      .orderBy(alertRules.createdAt);
    return ok({ rules: rows });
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
    const userId = auth.session.user.id;

    const [tracked] = await db
      .select({ id: watchlistItems.id })
      .from(watchlistItems)
      .where(and(eq(watchlistItems.userId, userId), eq(watchlistItems.productId, body.productId)))
      .limit(1);
    if (!tracked) return fail("You are not tracking this product", 403);

    const [active] = await db
      .select({ c: count() })
      .from(alertRules)
      .where(and(eq(alertRules.userId, userId), eq(alertRules.isActive, true)));
    const allowed = await canCreateAlertRule(userId, active?.c ?? 0);
    if (!allowed) return fail("Active alert rule limit reached for your plan", 403, { code: "ENTITLEMENT_LIMIT" });

    const now = new Date();
    const id = createId("rule");
    await db.insert(alertRules).values({
      id,
      userId,
      productId: body.productId,
      watchlistId: body.watchlistId ?? null,
      // Store the canonical name so the monitoring engine can evaluate it;
      // the API also accepts display aliases such as PRICE_BELOW_THRESHOLD.
      ruleType: canonicalRuleType(body.ruleType),
      threshold: body.threshold === undefined || body.threshold === null ? null : String(body.threshold),
      isActive: true,
      cooldownMinutes: body.cooldownMinutes ?? 60,
      channels: channelsToCsv(body.channels),
      createdAt: now,
      updatedAt: now,
    });

    const [row] = await db.select().from(alertRules).where(eq(alertRules.id, id)).limit(1);
    return ok({ rule: row }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}