import { getDb } from "@/db/client";
import { subscriptions, planEntitlements, plans } from "@/db/schema";

type SubscriptionRow = typeof subscriptions.$inferSelect;
import { eq, and, desc } from "drizzle-orm";

export type EntitlementKey =
  | "max_watchlists"
  | "max_products_total"
  | "max_alerts_per_day"
  | "max_active_alert_rules"
  | "refresh_interval_minutes"
  | "discord_enabled"
  | "api_access"
  | "historical_days"
  | "advanced_filters";

export type EntitlementMap = Record<EntitlementKey, number | boolean | string>;

const DEFAULT_FREE: EntitlementMap = {
  max_watchlists: 3,
  max_products_total: 25,
  max_alerts_per_day: 50,
  max_active_alert_rules: 10,
  refresh_interval_minutes: 60,
  discord_enabled: false,
  api_access: false,
  historical_days: 7,
  advanced_filters: false,
};

export async function getActiveSubscription(userId: string) {
  const db = getDb();
  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "active")))
    .orderBy(desc(subscriptions.updatedAt))
    .limit(1);
  if (sub) return sub;
  // trialing also counts
  const [trialing] = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "trialing")))
    .orderBy(desc(subscriptions.updatedAt))
    .limit(1);
  return trialing ?? null;
}

export async function getUserEntitlements(userId: string): Promise<{ planCode: string; planName: string; entitlements: EntitlementMap; subscription: SubscriptionRow | null }> {
  const db = getDb();
  const sub = await getActiveSubscription(userId);
  if (!sub) {
    return { planCode: "free", planName: "Free", entitlements: { ...DEFAULT_FREE }, subscription: null };
  }
  if (!sub.planId) return { planCode: "free", planName: "Free", entitlements: { ...DEFAULT_FREE }, subscription: sub };
  const [plan] = await db.select().from(plans).where(eq(plans.id, sub.planId)).limit(1);
  if (!plan) return { planCode: "free", planName: "Free", entitlements: { ...DEFAULT_FREE }, subscription: sub };

  const rows = await db.select().from(planEntitlements).where(eq(planEntitlements.planId, plan.id));
  const ent: EntitlementMap = { ...DEFAULT_FREE };
  for (const r of rows) {
    const k = r.key as EntitlementKey;
    if (!(k in ent)) continue;
    if (r.value === "true" || r.value === "false") ent[k] = r.value === "true";
    else if (r.value !== "" && Number.isFinite(Number(r.value))) ent[k] = Number(r.value);
    else ent[k] = r.value;
  }
  return { planCode: plan.code, planName: plan.name, entitlements: ent, subscription: sub };
}

export function getEntitlementNumber(ent: EntitlementMap, key: EntitlementKey, fallback: number): number {
  const v = ent[key];
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

export function getEntitlementBool(ent: EntitlementMap, key: EntitlementKey, fallback = false): boolean {
  const v = ent[key];
  return typeof v === "boolean" ? v : fallback;
}

export async function canAddProduct(userId: string, currentCount: number): Promise<boolean> {
  const ent = await getUserEntitlements(userId);
  const max = getEntitlementNumber(ent.entitlements, "max_products_total", 50);
  return max < 0 ? true : currentCount < max;
}

export async function canCreateWatchlist(userId: string, currentCount: number): Promise<boolean> {
  const ent = await getUserEntitlements(userId);
  const max = getEntitlementNumber(ent.entitlements, "max_watchlists", 3);
  return max < 0 ? true : currentCount < max;
}

export async function canCreateAlertRule(userId: string, currentCount: number): Promise<boolean> {
  const ent = await getUserEntitlements(userId);
  const max = getEntitlementNumber(ent.entitlements, "max_active_alert_rules", 10);
  return max < 0 ? true : currentCount < max;
}
