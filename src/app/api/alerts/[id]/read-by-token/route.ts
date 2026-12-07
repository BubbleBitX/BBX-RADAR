import { NextRequest } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db/client";
import { alerts, notificationDeliveries } from "@/db/schema";
import { fail, handleApiError } from "@/lib/api";
import { hashToken } from "@/lib/id";
import { getEnv } from "@/lib/env";

/**
 * One-click "mark as read" from an alert email. Deliberately works without a
 * session: the hashed, expiring token in the link IS the authorisation, scoped
 * to one alert + one delivery row. Tokens are single-purpose, never logged, and
 * stored only as a SHA-256 hash.
 */
type Ctx = { params: Promise<{ id: string }> };

async function resolveDelivery(alertId: string, token: string | null) {
  if (!token) return null;
  const env = getEnv();
  const db = getDb();
  const since = new Date(Date.now() - env.ALERT_ACTION_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ id: notificationDeliveries.id })
    .from(notificationDeliveries)
    .where(
      and(
        eq(notificationDeliveries.alertId, alertId),
        eq(notificationDeliveries.actionTokenHash, hashToken(token)),
        gt(notificationDeliveries.createdAt, since),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const { id } = await params;
    const token = new URL(req.url).searchParams.get("token");
    const delivery = await resolveDelivery(id, token);
    if (!delivery) return confirmationPage(false, id, token);

    const db = getDb();
    await db.update(alerts).set({ isRead: true }).where(eq(alerts.id, id));
    await db
      .update(notificationDeliveries)
      .set({ sentAt: new Date(), error: null })
      .where(eq(notificationDeliveries.id, delivery.id));

    return confirmationPage(true, id, token);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const { id } = await params;
    const token = new URL(req.url).searchParams.get("token");
    const delivery = await resolveDelivery(id, token);
    if (!delivery) return fail("This link is invalid or has expired", 400);
    const db = getDb();
    await db.update(alerts).set({ isRead: true }).where(eq(alerts.id, id));
    return Response.json({ ok: true, data: { id, isRead: true } });
  } catch (err) {
    return handleApiError(err);
  }
}

function confirmationPage(done: boolean, alertId: string, token: string | null): Response {
  const env = getEnv();
  const brand = env.NEXT_PUBLIC_APP_NAME;
  const heading = done ? "Alert marked as read" : "Mark this alert as read";
  const body = done ? "You can close this tab." : "Tap the button below to mark this alert as read.";
  const button = done
    ? `<a href="${env.NEXT_PUBLIC_APP_URL}/dashboard/alerts" style="display:inline-block;background:#111827;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:8px;">Open your alerts</a>`
    : `<form method="post"><button type="submit" style="display:inline-block;background:#111827;color:#fff;border:0;cursor:pointer;font-size:14px;font-weight:600;padding:10px 18px;border-radius:8px;">Mark as read</button></form>`;
  const html = [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + heading + "</title></head>",
    '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">',
    '<main style="max-width:420px;padding:32px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;text-align:center;">',
    '<p style="margin:0 0 12px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#6b7280;">' + brand + "</p>",
    '<h1 style="margin:0 0 12px;font-size:20px;color:#111827;">' + heading + "</h1>",
    '<p style="margin:0 0 20px;font-size:14px;color:#6b7280;">' + body + "</p>",
    button,
    "</main></body></html>",
  ].join("");
  void alertId;
  void token;
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
}
