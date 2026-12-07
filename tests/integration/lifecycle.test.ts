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
import { affiliateClicks, priceHistory, productSources, products, watchlistItems } from "@/db/schema";
import { createId } from "@/lib/id";
import { canAddProduct } from "@/lib/entitlements";
import * as register from "@/app/api/auth/register/route";
import * as login from "@/app/api/auth/login/route";
import * as logout from "@/app/api/auth/logout/route";
import * as watchlistsRoute from "@/app/api/watchlists/route";
import * as watchlistRoute from "@/app/api/watchlists/[id]/route";
import * as itemsRoute from "@/app/api/watchlists/[id]/items/route";
import * as itemRoute from "@/app/api/watchlists/[id]/items/[itemId]/route";
import * as rulesRoute from "@/app/api/alert-rules/route";
import * as alertsRoute from "@/app/api/alerts/route";
import * as alertRoute from "@/app/api/alerts/[id]/route";
import * as monitoringRoute from "@/app/api/monitoring/run/route";
import * as outboundRoute from "@/app/go/[productId]/route";

const BASE = "http://localhost:3000";

function jsonRequest(path: string, method: string, body?: unknown) {
  return new NextRequest(`${BASE}${path}`, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function call(fn: (...args: any[]) => any, ...args: any[]): Promise<Response> {
  return (await fn(...args)) as Response;
}

async function read(res: Response) {
  return (await res.json()) as any;
}

let userA: string;
let userB: string;
let defaultListId: string;
let secondListId: string;
let productA: string;
let productB: string;
let dropRuleId: string;
let alertId: string;

beforeAll(async () => {
  await migrateDatabase(getDb());
});

describe("full customer lifecycle", () => {
  it("registers a customer and provisions a default watchlist", async () => {
    const res = await call(register.POST, jsonRequest("/api/auth/register", "POST", {
      email: "alice@example.com",
      name: "Alice Tracker",
      password: "correct-horse-battery",
    }));
    expect(res.status).toBe(201);
    const data = await read(res);
    userA = data.data.user.id;
    expect(userA).toMatch(/^usr_/);
    expect(mockCookies.size).toBeGreaterThan(0);

    const lists = await call(watchlistsRoute.GET, jsonRequest("/api/watchlists", "GET"));
    expect(lists.status).toBe(200);
    const listData = await read(lists);
    expect(listData.data.watchlists).toHaveLength(1);
    expect(listData.data.watchlists[0].isDefault).toBe(true);
    defaultListId = listData.data.watchlists[0].id;
  });

  it("rejects a duplicate email", async () => {
    const res = await call(register.POST, jsonRequest("/api/auth/register", "POST", {
      email: "alice@example.com",
      name: "Alice Again",
      password: "correct-horse-battery",
    }));
    expect(res.status).toBe(409);
  });

  it("requires a session and rejects bad credentials", async () => {
    await call(logout.POST, jsonRequest("/api/auth/logout", "POST"));
    mockCookies.clear();
    const anonymous = await call(watchlistsRoute.GET, jsonRequest("/api/watchlists", "GET"));
    expect(anonymous.status).toBe(401);

    const bad = await call(login.POST, jsonRequest("/api/auth/login", "POST", {
      email: "alice@example.com",
      password: "wrong-password",
    }));
    expect(bad.status).toBe(401);

    const good = await call(login.POST, jsonRequest("/api/auth/login", "POST", {
      email: "alice@example.com",
      password: "correct-horse-battery",
    }));
    expect(good.status).toBe(200);
  });

  it("creates a second watchlist", async () => {
    const res = await call(watchlistsRoute.POST, jsonRequest("/api/watchlists", "POST", {
      name: "Reseller shortlist",
      description: "Sourcing candidates",
    }));
    expect(res.status).toBe(201);
    const data = await read(res);
    secondListId = data.data.watchlist.id;
    expect(secondListId).toBeTruthy();
  });

  it("adds a demo product and records an initial observation", async () => {
    const res = await call(itemsRoute.POST, 
      jsonRequest(`/api/watchlists/${defaultListId}/items`, "POST", {
        title: "Aurora Headphones",
        url: "demo://alice/aurora",
        brand: "Aurora",
        category: "Audio",
        currentPrice: 100,
        availability: "in_stock",
        source: "DEMO",
        desiredPrice: 85,
        demoScript: [
          { price: 100, availability: "in_stock" },
          { price: 80, availability: "in_stock" },
          { price: 70, availability: "in_stock" },
        ],
      }),
      { params: Promise.resolve({ id: defaultListId }) },
    );
    expect(res.status).toBe(201);
    const data = await read(res);
    productA = data.data.item.productId;
    expect(productA).toBeTruthy();

    const db = getDb();
    const history = await db.select().from(priceHistory).where(eq(priceHistory.productId, productA));
    expect(history).toHaveLength(1);
    expect(history[0].sourceId).toBeTruthy();
  });

  it("rejects tracking the same product twice", async () => {
    const res = await call(itemsRoute.POST, 
      jsonRequest(`/api/watchlists/${secondListId}/items`, "POST", {
        title: "Aurora Headphones",
        url: "demo://alice/aurora",
        currentPrice: 100,
        source: "DEMO",
      }),
      { params: Promise.resolve({ id: secondListId }) },
    );
    expect(res.status).toBe(409);
    const data = await read(res);
    expect(data.error.details.code).toBe("DUPLICATE_TRACKING");
  });

  it("moves a tracked product between watchlists and pauses/resumes it", async () => {
    const [row] = await getDb()
      .select({ id: watchlistItems.id, watchlistId: watchlistItems.watchlistId })
      .from(watchlistItems)
      .where(eq(watchlistItems.productId, productA));

    const moved = await call(
      itemRoute.PATCH,
      jsonRequest(`/api/watchlists/${row.watchlistId}/items/${row.id}`, "PATCH", {
        watchlistId: secondListId,
        isPaused: true,
        desiredPrice: 75,
      }),
      { params: Promise.resolve({ id: row.watchlistId, itemId: row.id }) },
    );
    expect(moved.status).toBe(200);
    const movedData = await read(moved);
    expect(movedData.data.item.watchlistId).toBe(secondListId);
    expect(movedData.data.item.isPaused).toBe(true);

    const resumed = await call(
      itemRoute.PATCH,
      jsonRequest(`/api/watchlists/${secondListId}/items/${row.id}`, "PATCH", { isPaused: false }),
      { params: Promise.resolve({ id: secondListId, itemId: row.id }) },
    );
    expect(resumed.status).toBe(200);
    expect((await read(resumed)).data.item.isPaused).toBe(false);
  });

  it("creates a price drop alert rule", async () => {
    const res = await call(rulesRoute.POST, jsonRequest("/api/alert-rules", "POST", {
      ruleType: "price_drop_pct",
      threshold: 10,
      productId: productA,
      watchlistId: defaultListId,
      channels: ["in_app", "email"],
      cooldownMinutes: 60,
    }));
    expect(res.status).toBe(201);
    const data = await read(res);
    dropRuleId = data.data.rule.id;
    expect(dropRuleId).toMatch(/^rule_/);
    expect(data.data.rule.channels).toBe("in_app,email");
  });

  it("executes monitoring, records an observation, detects the change, and generates an alert", async () => {
    const res = await call(monitoringRoute.POST, jsonRequest("/api/monitoring/run", "POST"));
    expect(res.status).toBe(200);
    const data = await read(res);
    expect(data.data.result.observationsRecorded).toBeGreaterThanOrEqual(1);
    expect(data.data.result.alertsFired).toBeGreaterThanOrEqual(1);

    const alertsRes = await call(alertsRoute.GET, jsonRequest("/api/alerts", "GET"));
    expect(alertsRes.status).toBe(200);
    const alertsData = await read(alertsRes);
    expect(alertsData.data.alerts).toHaveLength(1);
    expect(alertsData.data.unreadCount).toBe(1);
    expect(alertsData.data.alerts[0].type).toBe("PRICE_DROP");
    alertId = alertsData.data.alerts[0].id;
  });

  it("de-duplicates repeat alerts inside the cooldown window", async () => {
    await call(monitoringRoute.POST, jsonRequest("/api/monitoring/run", "POST"));
    const alertsRes = await call(alertsRoute.GET, jsonRequest("/api/alerts", "GET"));
    const alertsData = await read(alertsRes);
    expect(alertsData.data.alerts).toHaveLength(1);
  });

  it("detects a restock transition and generates a restock alert", async () => {
    const add = await call(itemsRoute.POST, 
      jsonRequest(`/api/watchlists/${defaultListId}/items`, "POST", {
        title: "Espresso Press",
        url: "demo://alice/espresso",
        currentPrice: 50,
        availability: "out_of_stock",
        source: "DEMO",
        demoScript: [
          { price: 50, availability: "out_of_stock" },
          { price: 50, availability: "in_stock" },
        ],
      }),
      { params: Promise.resolve({ id: defaultListId }) },
    );
    expect(add.status).toBe(201);
    productB = (await read(add)).data.item.productId;

    const rule = await call(rulesRoute.POST, jsonRequest("/api/alert-rules", "POST", {
      ruleType: "back_in_stock",
      productId: productB,
      watchlistId: defaultListId,
      cooldownMinutes: 0,
    }));
    expect(rule.status).toBe(201);

    await call(monitoringRoute.POST, jsonRequest("/api/monitoring/run", "POST"));
    await call(monitoringRoute.POST, jsonRequest("/api/monitoring/run", "POST"));

    const alertsRes = await call(alertsRoute.GET, jsonRequest("/api/alerts", "GET"));
    const alertsData = await read(alertsRes);
    const restock = alertsData.data.alerts.find((a: any) => a.type === "RESTOCK");
    expect(restock).toBeTruthy();
    expect(restock.productId).toBe(productB);
  });

  it("marks an alert as read and clears the unread count", async () => {
    const res = await call(alertRoute.PATCH, jsonRequest(`/api/alerts/${alertId}`, "PATCH", { isRead: true }), {
      params: Promise.resolve({ id: alertId }),
    });
    expect(res.status).toBe(200);

    const alertsRes = await call(alertsRoute.GET, jsonRequest("/api/alerts?filter=unread", "GET"));
    const alertsData = await read(alertsRes);
    expect(alertsData.data.alerts.every((a: any) => a.isRead === false)).toBe(true);
  });

  it("isolates watchlists, products, and alerts between customers", async () => {
    await call(logout.POST, jsonRequest("/api/auth/logout", "POST"));
    mockCookies.clear();
    const reg = await call(register.POST, jsonRequest("/api/auth/register", "POST", {
      email: "bob@example.com",
      name: "Bob Tracker",
      password: "correct-horse-battery",
    }));
    expect(reg.status).toBe(201);
    userB = (await read(reg)).data.user.id;
    expect(userB).toMatch(/^usr_/);

    const lists = await call(watchlistsRoute.GET, jsonRequest("/api/watchlists", "GET"));
    const listData = await read(lists);
    expect(listData.data.watchlists).toHaveLength(1);
    expect(listData.data.watchlists[0].id).not.toBe(defaultListId);

    const foreign = await call(watchlistRoute.GET, jsonRequest(`/api/watchlists/${defaultListId}`, "GET"), {
      params: Promise.resolve({ id: defaultListId }),
    });
    expect(foreign.status).toBe(404);

    const alertsRes = await call(alertsRoute.GET, jsonRequest("/api/alerts", "GET"));
    expect((await read(alertsRes)).data.alerts).toHaveLength(0);

    // Bob cannot create a rule for Alice's product.
    const rule = await call(rulesRoute.POST, jsonRequest("/api/alert-rules", "POST", {
      ruleType: "any_price_drop",
      productId: productA,
    }));
    expect(rule.status).toBe(403);
  });

  it("enforces plan entitlements deterministically", async () => {
    expect(await canAddProduct(userA, 0)).toBe(true);
    expect(await canAddProduct(userA, 25)).toBe(false);
  });

  it("records provider failures without inventing an out-of-stock observation", async () => {
    await call(logout.POST, jsonRequest("/api/auth/logout", "POST"));
    mockCookies.clear();
    await call(login.POST, jsonRequest("/api/auth/login", "POST", {
      email: "alice@example.com",
      password: "correct-horse-battery",
    }));

    const db = getDb();
    const blockedProduct = createId("prod");
    const blockedSource = createId("psrc");
    await db.insert(products).values({
      id: blockedProduct,
      createdBy: userA,
      title: "Blocked Host Fixture",
      canonicalUrl: "https://127.0.0.1/blocked",
      currency: "USD",
      currentPrice: 42,
      availabilityStatus: "in_stock",
      isActive: true,
      isMonitored: true,
    });
    await db.insert(productSources).values({
      id: blockedSource,
      productId: blockedProduct,
      sourceType: "JSON_ENDPOINT",
      sourceUrl: "https://127.0.0.1/blocked",
      isEnabled: true,
      failureCount: 0,
    });

    const before = await db.select().from(priceHistory).where(eq(priceHistory.productId, blockedProduct));
    const res = await call(monitoringRoute.POST, jsonRequest("/api/monitoring/run", "POST"));
    expect(res.status).toBe(200);
    const after = await db.select().from(priceHistory).where(eq(priceHistory.productId, blockedProduct));
    expect(after).toHaveLength(before.length);

    const [row] = await db.select().from(products).where(eq(products.id, blockedProduct));
    expect(row.availabilityStatus).toBe("in_stock");
    expect(row.currentPrice).toBe(42);
  });

  it("attributes outbound retailer clicks through /go", async () => {
    await getDb()
      .update(products)
      .set({ canonicalUrl: "https://www.amazon.com/dp/TESTASIN" })
      .where(eq(products.id, productA));

    const res = await call(
      outboundRoute.GET,
      new NextRequest(`${BASE}/go/${productA}?src=alert`),
      { params: Promise.resolve({ productId: productA }) },
    );
    expect(res.status).toBe(302);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("amazon.com/dp/TESTASIN");
    expect(location).toContain("tag=bbx-test-20");

    const clicks = await getDb()
      .select()
      .from(affiliateClicks)
      .where(eq(affiliateClicks.productId, productA));
    expect(clicks).toHaveLength(1);
    expect(clicks[0].provider).toBe("amazon");
    expect(clicks[0].source).toBe("alert");
    expect(clicks[0].userId).toBe(userA);
  });

  it("refuses to send a browser to a non-http product URL", async () => {
    await getDb().update(products).set({ canonicalUrl: "demo://alice/espresso" }).where(eq(products.id, productB));
    const res = await call(
      outboundRoute.GET,
      new NextRequest(`${BASE}/go/${productB}`),
      { params: Promise.resolve({ productId: productB }) },
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("location") ?? "").toContain(`/dashboard/products/${productB}`);
  });
});