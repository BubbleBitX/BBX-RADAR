import { describe, expect, it } from "vitest";
import { evaluateRule } from "../../src/lib/monitoring/engine";
import {
  demoProvider,
  assertSafeSourceUrl,
  normalizeAvailability,
  ProviderFailure,
} from "../../src/lib/monitoring/providers";

const ctx = (prev: number | null, cur: number, prevAvail = "in_stock", curAvail = "in_stock") => ({
  productId: "p1",
  previous: prev === null ? null : { price: prev, availabilityStatus: prevAvail },
  current: { price: cur, availabilityStatus: curAvail },
});

describe("rule evaluation", () => {
  it("triggers price_below whenever the current price is at or below the target", () => {
    expect(evaluateRule({ ruleType: "price_below", threshold: "90" }, ctx(100, 80)).triggered).toBe(true);
    expect(evaluateRule({ ruleType: "price_below", threshold: "70" }, ctx(100, 80)).triggered).toBe(false);
    // Already below target: still satisfies "price is at or below my target".
    // Repeat alerts are suppressed by the cooldown window, not by evaluation.
    expect(evaluateRule({ ruleType: "price_below", threshold: "90" }, ctx(80, 79)).triggered).toBe(true);
    // First observation for a product that is already under target must alert.
    expect(evaluateRule({ ruleType: "price_below", threshold: "90" }, ctx(null, 80)).triggered).toBe(true);
    // Exactly at target counts as hitting the target.
    expect(evaluateRule({ ruleType: "price_below", threshold: "80" }, ctx(120, 80)).triggered).toBe(true);
    // Display aliases accepted by the API resolve to the same rule.
    expect(evaluateRule({ ruleType: "PRICE_BELOW_THRESHOLD", threshold: "90" }, ctx(100, 80)).triggered).toBe(true);
  });

  it("triggers price_drop_pct only past the threshold", () => {
    expect(evaluateRule({ ruleType: "price_drop_pct", threshold: "15" }, ctx(100, 80)).triggered).toBe(true);
    expect(evaluateRule({ ruleType: "price_drop_pct", threshold: "25" }, ctx(100, 80)).triggered).toBe(false);
    expect(evaluateRule({ ruleType: "price_drop_pct", threshold: "15" }, ctx(100, 120)).triggered).toBe(false);
  });

  it("triggers back_in_stock only on a transition", () => {
    expect(evaluateRule({ ruleType: "back_in_stock", threshold: null }, ctx(100, 100, "out_of_stock", "in_stock")).triggered).toBe(true);
    expect(evaluateRule({ ruleType: "back_in_stock", threshold: null }, ctx(100, 100, "in_stock", "in_stock")).triggered).toBe(false);
    expect(evaluateRule({ ruleType: "back_in_stock", threshold: null }, ctx(100, 100, "in_stock", "out_of_stock")).triggered).toBe(false);
  });

  it("triggers any_price_drop on a decrease", () => {
    expect(evaluateRule({ ruleType: "any_price_drop", threshold: null }, ctx(100, 90)).triggered).toBe(true);
    expect(evaluateRule({ ruleType: "any_price_drop", threshold: null }, ctx(100, 100)).triggered).toBe(false);
  });

  it("supports availability rules and legacy rule aliases", () => {
    expect(evaluateRule({ ruleType: "availability", threshold: "out_of_stock" }, ctx(10, 10, "in_stock", "out_of_stock")).triggered).toBe(true);
    expect(evaluateRule({ ruleType: "RESTOCK", threshold: null }, ctx(10, 10, "out_of_stock", "in_stock")).triggered).toBe(true);
    expect(evaluateRule({ ruleType: "unknown_rule", threshold: null }, ctx(10, 9)).triggered).toBe(false);
  });
});

describe("demo provider", () => {
  const product = { id: "prod1", title: "Demo", brand: null, imageUrl: null, currentPrice: 100, currency: "USD" };

  it("is deterministic for a given tick and labelled as demo", async () => {
    const source = {
      id: "s1",
      productId: "prod1",
      sourceUrl: "demo://test",
      sourceType: "DEMO",
      providerId: "demo",
      externalProductId: null,
      metadataJson: JSON.stringify({
        demoScript: [
          { price: 100, availability: "in_stock" },
          { price: 80, availability: "out_of_stock" },
        ],
      }),
    };
    const a = await demoProvider.fetchObservation({ source, product, tick: 1 });
    const b = await demoProvider.fetchObservation({ source, product, tick: 1 });
    expect(a?.price).toBe(80);
    expect(a?.availabilityStatus).toBe("out_of_stock");
    expect(a).toEqual(b);
    expect(a?.raw).toMatchObject({ demo: true });
    expect(demoProvider.isDemo).toBe(true);
  });

  it("rejects non-demo URLs", async () => {
    await expect(
      demoProvider.fetchObservation({
        source: { id: "s1", productId: "p", sourceUrl: "https://example.com", sourceType: "DEMO", providerId: "demo", externalProductId: null, metadataJson: null },
        product,
        tick: 0,
      }),
    ).rejects.toBeInstanceOf(ProviderFailure);
  });
});

describe("availability normalization", () => {
  it("never converts unknown strings into out_of_stock", () => {
    expect(normalizeAvailability("in stock")).toBe("in_stock");
    expect(normalizeAvailability("sold out")).toBe("out_of_stock");
    expect(normalizeAvailability("weird-provider-state")).toBe("unknown");
    expect(normalizeAvailability(null)).toBe("unknown");
  });
});

describe("SSRF guard", () => {
  it("rejects private hosts and non-http protocols", () => {
    expect(() => assertSafeSourceUrl("http://127.0.0.1/price")).toThrow(ProviderFailure);
    expect(() => assertSafeSourceUrl("http://localhost:3000/price")).toThrow(ProviderFailure);
    expect(() => assertSafeSourceUrl("file:///etc/passwd")).toThrow(ProviderFailure);
    expect(() => assertSafeSourceUrl("http://169.254.169.254/latest/meta-data")).toThrow(ProviderFailure);
  });

  it("requires an explicit allowlist for public hosts", () => {
    expect(() => assertSafeSourceUrl("https://api.example.com/price")).toThrow(/allowed monitoring hosts|allowlist/i);
    process.env.MONITORING_ALLOWED_HOSTS = "example.com";
    try {
      expect(assertSafeSourceUrl("https://api.example.com/price").hostname).toBe("api.example.com");
      expect(() => assertSafeSourceUrl("https://evil.test/price")).toThrow(/allowlist/i);
    } finally {
      process.env.MONITORING_ALLOWED_HOSTS = "";
    }
  });
});