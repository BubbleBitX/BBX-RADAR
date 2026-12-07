/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";

const mockCookies = vi.hoisted(() => new Map<string, string>());

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      mockCookies.has(name) ? { name, value: mockCookies.get(name) as string } : undefined,
    set: (name: string, value: string) => {
      if (value === "") mockCookies.delete(name);
      else mockCookies.set(name, value);
    },
    delete: (name: string) => mockCookies.delete(name),
  }),
  headers: async () => new Headers(),
}));

import { getDb, migrateDatabase } from "@/db/client";
import { alerts, notificationDeliveries } from "@/db/schema";
import * as register from "@/app/api/auth/register/route";
import * as watchlistsRoute from "@/app/api/watchlists/route";
import * as itemsRoute from "@/app/api/watchlists/[id]/items/route";
import * as rulesRoute from "@/app/api/alert-rules/route";
import * as monitoringRoute from "@/app/api/monitoring/run/route";
import * as readByToken from "@/app/api/alerts/[id]/read-by-token/route";

const BASE = "http://localhost:3000";

function jsonRequest(path: string, method: string, body?: unknown) {
  return new NextRequest(`${BASE}${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

async function body(res: Response | undefined) {
  if (!res) throw new Error("route returned no response");
  return (await res.json()) as any;
}

/**
 * env.ts memoises its parse, and the worker reads the email config through it.
 * Re-running the parser is the only way to flip provider credentials mid-test.
 */
async function reloadEnv() {
  const { resetEnvCache } = await import("@/lib/env");
  resetEnvCache();
}

describe("alert email delivery", () => {
  beforeAll(async () => {
    await migrateDatabase(getDb());
    mockCookies.clear();
    process.env.RESEND_API_KEY = "";
    process.env.SMTP_HOST = "";
    process.env.EMAIL_PROVIDER = "";
  });

  /** Creates a customer with a tracked product whose first observation trips a rule. */
  async function setupTrackedProduct(ruleChannels: string) {
    mockCookies.clear();
    const email = `mailer${Date.now()}${Math.random().toString(16).slice(2, 8)}@example.com`;
    const regRes = await register.POST(jsonRequest("/api/auth/register", "POST", {
      email, name: "Mail Buyer", password: "correct-horse-battery",
    }));
    const reg = await body(regRes);
    if (!reg.data) throw new Error(`register failed: ${regRes.status} ${JSON.stringify(reg)}`);
    const userId = reg.data.user.id as string;

    const listsRes = await watchlistsRoute.GET();
    const lists = await body(listsRes);
    if (!lists.data) throw new Error(`watchlists failed: ${listsRes?.status} ${JSON.stringify(lists)}`);
    const watchlistId = lists.data.watchlists[0].id as string;
    const added = await body(await itemsRoute.POST(
      jsonRequest(`/api/watchlists/${watchlistId}/items`, "POST", {
        title: "Mail Widget", url: `demo://mail-${Date.now()}`, currentPrice: 250, source: "DEMO",
      }),
      { params: Promise.resolve({ id: watchlistId }) } as any,
    ));
    const productId = added.data.item.productId as string;

    await rulesRoute.POST(jsonRequest("/api/alert-rules", "POST", {
      productId, ruleType: "price_below", threshold: 10_000, channels: ruleChannels,
    }));
    return { userId, productId };
  }

  it("records an honest skipped delivery when email is not configured", async () => {
    const { userId } = await setupTrackedProduct("in_app,email");
    const result = await body(await monitoringRoute.POST(jsonRequest("/api/monitoring/run", "POST", {})));
    expect(result.data.result.alertsFired).toBeGreaterThanOrEqual(1);

    const db = getDb();
    const rows = await db.select().from(notificationDeliveries).where(eq(notificationDeliveries.userId, userId));
    expect(rows.length).toBe(1);
    expect(rows[0].channel).toBe("email");
    expect(rows[0].status).toBe("skipped");
    expect(rows[0].error).toMatch(/no email provider is configured/i);
    // Never a fake success: no sentAt and no tokenless "sent" row.
    expect(rows[0].sentAt).toBeNull();
  });

  it("sends a real email and issues a working one-click read link", async () => {
    const { userId } = await setupTrackedProduct("email");
    const db = getDb();
    // Detection first: the monitoring cycle is what creates the alert.
    const cycle = await body(await monitoringRoute.POST(jsonRequest("/api/monitoring/run", "POST", {})));
    expect(cycle.data.result.alertsFired).toBeGreaterThanOrEqual(1);

    const [alert] = await db.select().from(alerts).where(eq(alerts.userId, userId));
    expect(alert).toBeTruthy();
    expect(alert.isRead).toBe(false);

    // Drive the send path with a stubbed Resend endpoint.
    const sent: Array<Record<string, unknown>> = [];
    const fetchMock = vi.fn(async (_url: unknown, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return Response.json({ id: `msg_${sent.length}` }, { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    process.env.RESEND_API_KEY = "re_test_key";
    await reloadEnv();

    const { deliverAlert } = await import("@/lib/alerts/engine");
    await deliverAlert({
      alertId: alert.id,
      userId,
      channels: ["email"],
      title: alert.title,
      message: alert.message,
      now: new Date(),
    });

    expect(sent.length).toBe(1);
    const delivered = sent[0] as { to: string[]; html: string; text: string; subject: string };
    expect(delivered.subject).toMatch(/target price/i);
    expect(delivered.html).toContain("read-by-token?token=");
    expect(delivered.html).toContain("/dashboard/alerts");

    const allRows = await db.select().from(notificationDeliveries).where(eq(notificationDeliveries.alertId, alert.id));
    const row = allRows.find((r) => r.status !== "skipped") as (typeof allRows)[number];
    expect(row).toBeTruthy();
    expect(row.channel).toBe("email");
    expect(row.status).toBe("sent");
    expect(row.attempts).toBe(1);
    expect(row.sentAt).not.toBeNull();
    // The token in the email is stored only as a hash, never in clear.
    const rawToken = /read-by-token\?token=([a-f0-9]+)/.exec(delivered.html)?.[1] as string;
    expect(rawToken).toBeTruthy();
    expect(row.actionTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(row.actionTokenHash).not.toBe(rawToken);

    // Following the emailed link marks the alert read - no session needed.
    mockCookies.clear();
    const followed = await readByToken.GET(
      new NextRequest(`${BASE}/api/alerts/${alert.id}/read-by-token?token=${rawToken}`),
      { params: Promise.resolve({ id: alert.id }) } as any,
    );
    expect(followed.status).toBe(200);
    const [afterClick] = await db.select().from(alerts).where(eq(alerts.id, alert.id));
    expect(afterClick.isRead).toBe(true);

    // A forged or reused token must not authorise anything.
    const forged = await readByToken.GET(
      new NextRequest(`${BASE}/api/alerts/${alert.id}/read-by-token?token=${"0".repeat(48)}`),
      { params: Promise.resolve({ id: alert.id }) } as any,
    );
    expect(forged.status).toBe(200);
    const forgedHtml = await forged.text();
    expect(forgedHtml).toContain("Mark this alert as read");
    const forgedPost = await readByToken.POST(
      new NextRequest(`${BASE}/api/alerts/${alert.id}/read-by-token?token=${"0".repeat(48)}`),
      { params: Promise.resolve({ id: alert.id }) } as any,
    );
    expect(forgedPost.status).toBe(400);

    // Retries are not spent on a success.
    expect(sent.length).toBe(1);

    process.env.RESEND_API_KEY = "";
    vi.unstubAllGlobals();
  });

  it("retries a provider failure, then records an honest failed delivery", async () => {
    const { userId } = await setupTrackedProduct("email");
    await body(await monitoringRoute.POST(jsonRequest("/api/monitoring/run", "POST", {})));
    const db = getDb();
    const [cycleAlert] = await db.select().from(alerts).where(eq(alerts.userId, userId));
    expect(cycleAlert).toBeTruthy();

    const attempts: string[] = [];
    const fetchMock = vi.fn(async () => {
      attempts.push("call");
      return Response.json({ message: "domain is not verified" }, { status: 403 });
    });
    vi.stubGlobal("fetch", fetchMock);
    process.env.RESEND_API_KEY = "re_test_key";
    await reloadEnv();

    const { deliverAlert } = await import("@/lib/alerts/engine");
    await deliverAlert({
      alertId: cycleAlert.id,
      userId,
      channels: ["email"],
      title: cycleAlert.title,
      message: cycleAlert.message,
      now: new Date(),
    });

    expect(attempts.length).toBe(3);
    const rows = await db.select().from(notificationDeliveries).where(eq(notificationDeliveries.alertId, cycleAlert.id));
    // Only this test's attempts (3 retries); other alerts in the shared test DB are irrelevant.
    const failed = rows.sort((a, b) => Number(b.createdAt) - Number(a.createdAt))[0];
    expect(failed).toBeTruthy();
    expect(failed.attempts).toBe(3);
    expect(failed.sentAt).toBeNull();
    expect(failed.error).toContain("domain is not verified");

    process.env.RESEND_API_KEY = "";
    vi.unstubAllGlobals();
  });
});