import { and, desc, eq, gte } from "drizzle-orm";
import { getDb } from "@/db/client";
import { alertRules, alerts, notificationDeliveries, products, users } from "@/db/schema";
import { createId, createToken, hashToken } from "@/lib/id";
import { getEnv } from "@/lib/env";
import { activeEmailProvider, sendEmail } from "@/lib/email";
import { buildAlertEmail } from "@/lib/email-templates";
import type { AlertEvaluationContext } from "@/lib/monitoring/types";

export type RuleLike = { ruleType: string; threshold: string | null };

export type AlertType =
  | "PRICE_BELOW_TARGET"
  | "PRICE_DROP"
  | "RESTOCK"
  | "BACK_IN_STOCK"
  | "AVAILABILITY_CHANGE";

const RULE_ALIASES: Record<string, string> = {
  PRICE_BELOW_THRESHOLD: "price_below",
  TARGET_PRICE: "price_below",
  PERCENT_DROP: "price_drop_pct",
  PRICE_DROP_PERCENT: "price_drop_pct",
  RESTOCK: "back_in_stock",
  AVAILABILITY: "availability",
};

/** Canonical rule type, tolerating legacy/display names from the UI. */
export function canonicalRuleType(ruleType: string): string {
  return RULE_ALIASES[ruleType] ?? ruleType;
}

export function asNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/**
 * Pure rule evaluation. A provider/observation failure is never represented
 * here: callers only evaluate with a real observation.
 */
export function evaluateRule(
  rule: RuleLike,
  ctx: AlertEvaluationContext,
): { triggered: boolean; reason: string } {
  const ruleType = canonicalRuleType(rule.ruleType);
  const prevPrice = ctx.previous?.price ?? null;
  const prevAvail = ctx.previous?.availabilityStatus ?? null;
  const curPrice = ctx.current.price;
  const curAvail = ctx.current.availabilityStatus;
  const threshold = asNumber(rule.threshold);

  switch (ruleType) {
    case "price_below": {
      if (threshold === null) return { triggered: false, reason: "" };
      // Target-price rule: the condition is "the price is at or below the target",
      // not "the price crossed the target during this run". A product already
      // below target when tracking starts must alert too. Repeat alerts are
      // suppressed by the cooldown window in createAlertIfNew.
      if (curPrice <= threshold) {
        return { triggered: true, reason: `Price ${curPrice} is at or below target ${threshold}` };
      }
      return { triggered: false, reason: "" };
    }
    case "price_drop_pct": {
      if (threshold === null || prevPrice === null || prevPrice <= 0) return { triggered: false, reason: "" };
      const dropPct = ((prevPrice - curPrice) / prevPrice) * 100;
      if (curPrice < prevPrice && dropPct >= threshold) {
        return {
          triggered: true,
          reason: `Price dropped ${dropPct.toFixed(1)}% (${prevPrice} -> ${curPrice})`,
        };
      }
      return { triggered: false, reason: "" };
    }
    case "any_price_drop": {
      if (prevPrice !== null && curPrice < prevPrice) {
        return { triggered: true, reason: `Price dropped ${prevPrice} -> ${curPrice}` };
      }
      return { triggered: false, reason: "" };
    }
    case "back_in_stock":
    case "restock": {
      if (prevAvail && prevAvail !== "in_stock" && curAvail === "in_stock") {
        return { triggered: true, reason: `Availability changed ${prevAvail} -> ${curAvail}` };
      }
      return { triggered: false, reason: "" };
    }
    case "availability": {
      const target = (rule.threshold ?? "").toLowerCase();
      if (!target) return { triggered: false, reason: "" };
      if (curAvail === target && prevAvail !== target) {
        return { triggered: true, reason: `Availability is now ${target}` };
      }
      return { triggered: false, reason: "" };
    }
    default:
      return { triggered: false, reason: "" };
  }
}

export function alertTypeFor(ruleType: string): AlertType {
  switch (canonicalRuleType(ruleType)) {
    case "price_below":
      return "PRICE_BELOW_TARGET";
    case "price_drop_pct":
    case "any_price_drop":
      return "PRICE_DROP";
    case "back_in_stock":
    case "restock":
      return "RESTOCK";
    default:
      return "AVAILABILITY_CHANGE";
  }
}

export function parseChannels(raw: string): string[] {
  return raw
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
}

export type CreateAlertInput = {
  userId: string;
  productId: string | null;
  ruleId: string | null;
  type: AlertType;
  severity?: "info" | "warning" | "critical";
  title: string;
  message: string;
  payload?: Record<string, unknown>;
  channels: string[];
  cooldownMinutes: number;
  now?: Date;
};

/**
 * Creates an alert at most once per cooldown window for a rule+product.
 * Detection and delivery are separate: this only persists the event.
 * Returns null when the event was suppressed as a duplicate.
 */
export async function createAlertIfNew(input: CreateAlertInput): Promise<string | null> {
  const db = getDb();
  const now = input.now ?? new Date();
  const cooldownMs = Math.max(0, input.cooldownMinutes) * 60_000;

  if (input.ruleId) {
    const since = new Date(now.getTime() - cooldownMs);
    const recent = await db
      .select({ id: alerts.id })
      .from(alerts)
      .where(and(eq(alerts.ruleId, input.ruleId), gte(alerts.createdAt, since)))
      .orderBy(desc(alerts.createdAt))
      .limit(1);
    if (recent.length > 0) return null;
  }

  const id = createId("alr");
  await db.insert(alerts).values({
    id,
    userId: input.userId,
    productId: input.productId,
    ruleId: input.ruleId,
    type: input.type,
    severity: input.severity ?? "info",
    title: input.title,
    message: input.message,
    payloadJson: input.payload ? JSON.stringify(input.payload) : null,
    isRead: false,
    createdAt: now,
  });

  await deliverAlert({
    alertId: id,
    userId: input.userId,
    channels: input.channels,
    title: input.title,
    message: input.message,
    now,
  });

  return id;
}

/**
/**
 * Notification delivery is best-effort and isolated from detection: a mail outage
 * must never fail or roll back the monitoring run that produced the alert.
 *
 * Every attempt is recorded honestly. A delivery is only ever marked "sent" after
 * the provider accepted it; unconfigured channels are "skipped"; exhausted
 * retries are "failed" - never a silent success.
 */
export async function deliverAlert(input: {
  alertId: string;
  userId: string;
  channels: string[];
  title: string;
  message: string;
  now: Date;
}): Promise<void> {
  const external = input.channels.filter((c) => c === "email" || c === "discord");
  if (external.length === 0) return;

  for (const channel of external) {
    if (channel === "discord") {
      // Discord delivery has no send path yet; record that plainly.
      await recordDelivery({ ...input, channel, status: getEnv().DISCORD_BOT_TOKEN ? "queued" : "skipped" });
      continue;
    }
    await deliverAlertEmail(input);
  }
}

async function deliverAlertEmail(input: {
  alertId: string;
  userId: string;
  title: string;
  message: string;
  now: Date;
}): Promise<void> {
  const db = getDb();
  const env = getEnv();
  const provider = activeEmailProvider();
  if (!provider) {
    await recordDelivery({ ...input, channel: "email", status: "skipped", error: "No email provider is configured" });
    return;
  }

  const [recipient] = await db
    .select({ email: users.email, name: users.name })
    .from(users)
    .where(eq(users.id, input.userId))
    .limit(1);
  if (!recipient?.email) {
    await recordDelivery({ ...input, channel: "email", status: "failed", error: "Recipient has no email address" });
    return;
  }

  const productTitle = await alertProductTitle(input.alertId);
  const actionToken = createToken(24);
  const appUrl = (env.NEXT_PUBLIC_APP_URL || env.APP_URL).replace(/\/+$/, "");
  const deliveryId = createId("dlv");

  const email = buildAlertEmail({
    recipientName: recipient.name,
    productTitle,
    alertTitle: input.title,
    alertMessage: input.message,
    markReadUrl: `${appUrl}/api/alerts/${input.alertId}/read-by-token?token=${actionToken}`,
    dashboardUrl: `${appUrl}/dashboard/alerts`,
  });

  await recordDelivery({
    ...input,
    channel: "email",
    status: "queued",
    id: deliveryId,
    actionTokenHash: hashToken(actionToken),
  });

  const maxAttempts = env.EMAIL_DELIVERY_MAX_ATTEMPTS;
  let lastError = "";
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const result = await sendEmail(
      { to: recipient.email, subject: email.subject, html: email.html, text: email.text, headers: email.headers },
      { timeoutMs: env.EMAIL_DELIVERY_TIMEOUT_MS },
    );
    const attemptedAt = new Date();

    if (result.status === "sent") {
      await db
        .update(notificationDeliveries)
        .set({
          status: "sent",
          attempts: attempt,
          sentAt: attemptedAt,
          lastAttemptAt: attemptedAt,
          providerMessageId: result.providerMessageId,
          error: null,
        })
        .where(eq(notificationDeliveries.id, deliveryId));
      return;
    }

    lastError = result.error;
    await db
      .update(notificationDeliveries)
      .set({ attempts: attempt, lastAttemptAt: attemptedAt, error: lastError.slice(0, 500) })
      .where(eq(notificationDeliveries.id, deliveryId));

    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
    }
  }

  // Out of retries: fail loudly rather than pretending the customer was notified.
  await db
    .update(notificationDeliveries)
    .set({ status: "failed", error: lastError.slice(0, 500) })
    .where(eq(notificationDeliveries.id, deliveryId));
  console.error("alert email delivery failed", { alertId: input.alertId, attempts: maxAttempts, error: lastError });
}

async function alertProductTitle(alertId: string): Promise<string> {
  const db = getDb();
  const [row] = await db
    .select({ title: products.title })
    .from(alerts)
    .leftJoin(products, eq(alerts.productId, products.id))
    .where(eq(alerts.id, alertId))
    .limit(1);
  return row?.title ?? "Product";
}

/** Delivery bookkeeping must never fail the monitoring run. */
async function recordDelivery(input: {
  alertId: string;
  userId: string;
  channel: string;
  status: string;
  now: Date;
  id?: string;
  error?: string;
  actionTokenHash?: string;
}): Promise<void> {
  const db = getDb();
  try {
    await db.insert(notificationDeliveries).values({
      id: input.id ?? createId("dlv"),
      alertId: input.alertId,
      userId: input.userId,
      channel: input.channel,
      status: input.status,
      attempts: 0,
      lastAttemptAt: input.now,
      error: input.error ?? null,
      actionTokenHash: input.actionTokenHash ?? null,
      createdAt: input.now,
    });
  } catch (err) {
    console.error("notification delivery record failed", { channel: input.channel, err: String(err) });
  }
}

/** Load active rules that apply to a product for a given user. */
export async function loadActiveRules(userId: string, productId: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(alertRules)
    .where(and(eq(alertRules.userId, userId), eq(alertRules.productId, productId), eq(alertRules.isActive, true)));
  return rows;
}

export async function productTitle(productId: string): Promise<string> {
  const db = getDb();
  const [p] = await db.select({ title: products.title }).from(products).where(eq(products.id, productId)).limit(1);
  return p?.title ?? "Product";
}