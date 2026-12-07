import { describe, expect, it } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  affiliateEpc,
  breakEvenCustomers,
  estimateAffiliateRevenue,
  estimateArpu,
  estimateLtv,
  estimateMrr,
  monthlyValue,
  paybackMonths,
  summarizeRevenue,
} from "@/lib/revenue-model";
import { buildAffiliateUrl, detectAffiliateProgram, isSafeOutboundUrl, type AffiliateConfig } from "@/lib/affiliate";

const CONFIG: AffiliateConfig = { amazonTag: "bbx-20", ebayCampaignId: "5338000000", trackingEnabled: true };

describe("affiliate link tagging", () => {
  it("detects programs by host", () => {
    expect(detectAffiliateProgram("https://www.amazon.com/dp/B0TEST")).toBe("amazon");
    expect(detectAffiliateProgram("https://www.ebay.com/itm/123")).toBe("ebay");
    expect(detectAffiliateProgram("https://shop.myshopify.com/products/x")).toBe("shopify");
    expect(detectAffiliateProgram("https://example.com/p/1")).toBe("other");
    expect(detectAffiliateProgram("demo://alice/thing")).toBe("none");
  });

  it("sets the Amazon tag without dropping existing params", () => {
    const out = buildAffiliateUrl("https://www.amazon.com/dp/B0TEST?th=1&tag=old-20", CONFIG);
    const url = new URL(out.url);
    expect(out.program).toBe("amazon");
    expect(out.tagged).toBe(true);
    expect(url.searchParams.get("tag")).toBe("bbx-20");
    expect(url.searchParams.get("th")).toBe("1");
  });

  it("adds eBay campaign tracking and a custom id", () => {
    const out = buildAffiliateUrl("https://www.ebay.com/itm/123", CONFIG, { customId: "prod_1" });
    const url = new URL(out.url);
    expect(out.program).toBe("ebay");
    expect(url.searchParams.get("campid")).toBe("5338000000");
    expect(url.searchParams.get("customid")).toBe("prod_1");
    expect(url.searchParams.get("mkcid")).toBe("1");
  });

  it("passes untaggable links through unchanged", () => {
    const out = buildAffiliateUrl("https://example.com/p/1", CONFIG);
    expect(out.tagged).toBe(false);
    expect(out.url).toBe("https://example.com/p/1");
  });

  it("rejects unsafe outbound protocols", () => {
    expect(isSafeOutboundUrl("https://example.com")).toBe(true);
    expect(isSafeOutboundUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeOutboundUrl("demo://alice/thing")).toBe(false);
    expect(isSafeOutboundUrl(null)).toBe(false);
  });
});

describe("revenue model", () => {
  it("computes EPC as conversion x AOV x commission", () => {
    expect(affiliateEpc(DEFAULT_ASSUMPTIONS)).toBe(0.07);
    expect(estimateAffiliateRevenue(1000, DEFAULT_ASSUMPTIONS)).toBe(68.25);
    expect(estimateAffiliateRevenue(0, DEFAULT_ASSUMPTIONS)).toBe(0);
  });

  it("normalizes monthly and annual subscriptions", () => {
    expect(monthlyValue(19.99)).toBe(19.99);
    expect(monthlyValue(120, "year")).toBe(10);
    expect(estimateMrr([
      { monthlyPrice: 19.99, status: "active" },
      { monthlyPrice: 39.99, status: "trialing" },
      { monthlyPrice: 39.99, status: "canceled" },
    ])).toBe(59.98);
  });

  it("computes ARPU and LTV at gross margin", () => {
    expect(estimateArpu(1999, 100)).toBe(19.99);
    expect(estimateArpu(100, 0)).toBe(0);
    expect(estimateLtv(DEFAULT_ASSUMPTIONS, 19.99)).toBe(377.59);
    expect(estimateLtv({ ...DEFAULT_ASSUMPTIONS, monthlyChurn: 0 }, 19.99)).toBeNull();
  });

  it("computes CAC payback and break-even customers", () => {
    expect(paybackMonths(25, 19.99, 0.85)).toBe(1.47);
    expect(paybackMonths(0, 19.99, 0.85)).toBe(0);
    expect(breakEvenCustomers(DEFAULT_ASSUMPTIONS, 19.99)).toBe(47);
    expect(breakEvenCustomers(DEFAULT_ASSUMPTIONS, 0.5)).toBeNull();
  });

  it("summarizes combined subscription and affiliate revenue", () => {
    const summary = summarizeRevenue(1999, 100, 10000);
    expect(summary.affiliate).toBe(682.5);
    expect(summary.total).toBe(2681.5);
    expect(summary.arpu).toBe(19.99);
    expect(summary.ltv).toBe(377.59);
  });
});
