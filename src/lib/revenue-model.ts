export type RevenueAssumptions = {
  /** Share of outbound clicks that become a purchase (industry range 2-6%). */
  conversionRate: number;
  /** Average order value in USD. */
  averageOrderValue: number;
  /** Blended affiliate commission on the order value. */
  commissionRate: number;
  /** Monthly logo churn (fraction of paying customers lost per month). */
  monthlyChurn: number;
  /** Gross margin on subscription revenue after payment + infra costs. */
  grossMargin: number;
  /** Fixed monthly operating cost in USD (hosting, tooling, etc.). */
  fixedMonthlyCosts: number;
  /** Variable cost per tracked customer per month (monitoring calls, storage). */
  variableCostPerCustomer: number;
};

/**
 * Explicit, editable assumptions. The admin dashboard labels every output as
 * an estimate and never stores a "revenue" figure as if it were a real payout.
 */
export const DEFAULT_ASSUMPTIONS: RevenueAssumptions = {
  conversionRate: 0.035,
  averageOrderValue: 65,
  commissionRate: 0.03,
  monthlyChurn: 0.045,
  grossMargin: 0.85,
  fixedMonthlyCosts: 750,
  variableCostPerCustomer: 0.9,
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Revenue per outbound click = conversion x AOV x commission. */
export function affiliateEpc(a: Pick<RevenueAssumptions, "conversionRate" | "averageOrderValue" | "commissionRate">): number {
  return round2(a.conversionRate * a.averageOrderValue * a.commissionRate);
}

export function estimateAffiliateRevenue(
  clicks: number,
  a: Pick<RevenueAssumptions, "conversionRate" | "averageOrderValue" | "commissionRate">,
): number {
  if (!Number.isFinite(clicks) || clicks <= 0) return 0;
  // Uses the unrounded rate so large click volumes don't compound a rounding bias.
  return round2(clicks * a.conversionRate * a.averageOrderValue * a.commissionRate);
}

export type SubscriptionRevenueRow = { monthlyPrice: number; interval?: string | null; status?: string | null };

/** Normalize a subscription to its monthly value. Annual plans cost 12x. */
export function monthlyValue(monthlyPrice: number, interval?: string | null): number {
  if (interval === "year" || interval === "annual" || interval === "yearly") return monthlyPrice / 12;
  return monthlyPrice;
}

export function estimateMrr(rows: SubscriptionRevenueRow[]): number {
  return round2(
    rows
      .filter((r) => !r.status || r.status === "active" || r.status === "trialing")
      .reduce((sum, r) => sum + monthlyValue(r.monthlyPrice, r.interval), 0),
  );
}

export function estimateArpu(mrr: number, payingCustomers: number): number {
  if (payingCustomers <= 0) return 0;
  return round2(mrr / payingCustomers);
}

/** Customer lifetime value at gross margin. Returns null when churn is 0. */
export function estimateLtv(
  a: Pick<RevenueAssumptions, "monthlyChurn" | "grossMargin">,
  arpu: number,
): number | null {
  if (arpu <= 0) return 0;
  if (a.monthlyChurn <= 0) return null;
  return round2((arpu * a.grossMargin) / a.monthlyChurn);
}

/** Months to recover acquisition cost from gross-margin ARPU. */
export function paybackMonths(cac: number, arpu: number, grossMargin: number): number | null {
  const contribution = arpu * grossMargin;
  if (cac <= 0) return 0;
  if (contribution <= 0) return null;
  return round2(cac / contribution);
}

/** Paying customers needed to cover fixed costs. Null when each customer is unprofitable. */
export function breakEvenCustomers(
  a: Pick<RevenueAssumptions, "fixedMonthlyCosts" | "grossMargin" | "variableCostPerCustomer">,
  arpu: number,
): number | null {
  const contribution = arpu * a.grossMargin - a.variableCostPerCustomer;
  if (contribution <= 0) return null;
  return Math.ceil(a.fixedMonthlyCosts / contribution);
}

export type RevenueSummary = {
  mrr: number;
  affiliate: number;
  total: number;
  epc: number;
  arpu: number;
  ltv: number | null;
};

export function summarizeRevenue(
  mrr: number,
  payingCustomers: number,
  clicks: number,
  a: RevenueAssumptions = DEFAULT_ASSUMPTIONS,
): RevenueSummary {
  const affiliate = estimateAffiliateRevenue(clicks, a);
  const arpu = estimateArpu(mrr, payingCustomers);
  return {
    mrr: round2(mrr),
    affiliate,
    total: round2(mrr + affiliate),
    epc: affiliateEpc(a),
    arpu,
    ltv: estimateLtv(a, arpu),
  };
}
