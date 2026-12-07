import { describe, expect, it } from "vitest";
import { calculateMargin } from "../../src/lib/margin";

describe("calculateMargin", () => {
  it("reports missing purchase/resale inputs instead of inventing values", () => {
    const result = calculateMargin({
      purchasePrice: null,
      expectedResalePrice: 200,
      shipping: 5,
      taxes: 0,
      platformCommissionPct: 10,
      otherExpenses: 0,
    });
    expect(result.complete).toBe(false);
    expect(result.missing).toEqual(["purchasePrice"]);
    expect(result.netMargin).toBeNull();
  });

  it("computes total cost, commission, net margin, and margin percent", () => {
    const result = calculateMargin({
      purchasePrice: 100,
      expectedResalePrice: 200,
      shipping: 10,
      taxes: 5,
      platformCommissionPct: 10,
      otherExpenses: 5,
    });
    expect(result.complete).toBe(true);
    expect(result.totalCost).toBe(120);
    expect(result.commissionAmount).toBe(20);
    expect(result.grossDifference).toBe(100);
    expect(result.netMargin).toBe(60);
    expect(result.marginPct).toBe(30);
  });

  it("shows negative margin honestly", () => {
    const result = calculateMargin({
      purchasePrice: 150,
      expectedResalePrice: 100,
      shipping: 10,
      taxes: 0,
      platformCommissionPct: 10,
      otherExpenses: 0,
    });
    expect(result.netMargin).toBe(-70);
    expect(result.marginPct).toBe(-70);
  });

  it("clamps commission at 100 percent and treats blank expenses as zero", () => {
    const result = calculateMargin({
      purchasePrice: 10,
      expectedResalePrice: 20,
      shipping: null,
      taxes: null,
      platformCommissionPct: 500,
      otherExpenses: null,
    });
    expect(result.commissionAmount).toBe(20);
    expect(result.netMargin).toBe(-10);
  });
});
