import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageAdmin } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { affiliateClicks, plans, subscriptions, users } from "@/db/schema";
import { count, eq, gte, inArray, sql } from "drizzle-orm";
import {
  DEFAULT_ASSUMPTIONS,
  affiliateEpc,
  breakEvenCustomers,
  estimateAffiliateRevenue,
  estimateArpu,
  estimateLtv,
  estimateMrr,
  paybackMonths,
} from "@/lib/revenue-model";
import { formatMoney } from "@/lib/format";

export const metadata = { title: "Revenue Model" };

const ASSUMED_CAC = 25;

export default async function AdminRevenuePage() {
  const user = await requirePageAdmin();
  const db = getDb();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const paying = await db
    .select({ price: plans.monthlyPrice, status: subscriptions.status })
    .from(subscriptions)
    .innerJoin(plans, eq(subscriptions.planId, plans.id))
    .where(inArray(subscriptions.status, ["active", "trialing"]));
  const mrr = estimateMrr(paying.map((p) => ({ monthlyPrice: p.price, status: p.status })));

  const [userCount] = await db.select({ value: count() }).from(users);
  const [clicks30] = await db
    .select({ value: count() })
    .from(affiliateClicks)
    .where(gte(affiliateClicks.createdAt, since));
  const [clicksAll] = await db.select({ value: count() }).from(affiliateClicks);
  const byProvider = await db
    .select({ provider: affiliateClicks.provider, value: count() })
    .from(affiliateClicks)
    .where(gte(affiliateClicks.createdAt, since))
    .groupBy(affiliateClicks.provider)
    .orderBy(sql`count(*) desc`);

  const clicks = clicks30?.value ?? 0;
  const paidCustomers = paying.length;
  const epc = affiliateEpc(DEFAULT_ASSUMPTIONS);
  const affiliate = estimateAffiliateRevenue(clicks, DEFAULT_ASSUMPTIONS);
  const arpu = estimateArpu(mrr, paidCustomers);
  // Before the first paying customer, model with the Pro price so the economics are visible.
  const modelArpu = arpu > 0 ? arpu : 19.99;
  const ltv = estimateLtv(DEFAULT_ASSUMPTIONS, modelArpu);
  const breakEven = breakEvenCustomers(DEFAULT_ASSUMPTIONS, modelArpu);
  const payback = paybackMonths(ASSUMED_CAC, modelArpu, DEFAULT_ASSUMPTIONS.grossMargin);

  const stats = [
    { label: "MRR", value: formatMoney(mrr), note: `${paidCustomers} paying customer${paidCustomers === 1 ? "" : "s"}` },
    { label: "Affiliate (30d est.)", value: formatMoney(affiliate), note: `${clicks} outbound click${clicks === 1 ? "" : "s"}` },
    { label: "Combined run-rate", value: formatMoney(mrr + affiliate), note: "Subscriptions + affiliate" },
    { label: "Registered users", value: String(userCount?.value ?? 0), note: "All accounts" },
  ];

  const scenarios = [1000, 10000, 100000];
  const customerScenarios = [10, 100, 1000];

  return (
    <DashboardShell user={user} title="Revenue Model" subtitle="Live subscriptions plus assumed affiliate economics — estimates, not payouts.">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="panel p-5">
              <div className="text-sm text-ink-muted">{s.label}</div>
              <div className="mt-2 font-display text-3xl text-ink">{s.value}</div>
              <div className="mt-1 text-xs text-ink-muted">{s.note}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <div className="panel">
            <div className="border-b border-line px-5 py-4">
              <h3 className="text-base font-semibold text-ink">Outbound clicks by program (30 days)</h3>
              <p className="text-sm text-ink-muted">Only clicks routed through /go are counted.</p>
            </div>
            {byProvider.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-ink-muted">
                No outbound clicks yet. Add a product with a retailer URL and open it from the product page.
              </div>
            ) : (
              <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr><th>Program</th><th>Clicks</th><th>Share</th><th>Est. GMV</th><th>Est. commission</th></tr>
                </thead>
                <tbody>
                  {byProvider.map((row) => {
                    const share = clicks > 0 ? (row.value / clicks) * 100 : 0;
                    const gmv = row.value * DEFAULT_ASSUMPTIONS.conversionRate * DEFAULT_ASSUMPTIONS.averageOrderValue;
                    return (
                      <tr key={row.provider}>
                        <td className="font-medium capitalize text-ink">{row.provider}</td>
                        <td>{row.value}</td>
                        <td>{share.toFixed(1)}%</td>
                        <td>{formatMoney(gmv)}</td>
                        <td>{formatMoney(gmv * DEFAULT_ASSUMPTIONS.commissionRate)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            )}
            <p className="border-t border-line px-5 py-3 text-xs text-ink-muted">
              Lifetime clicks: {clicksAll?.value ?? 0}. Purchases are attributed by the retailer, so commission figures are modelled, never reconciled payouts.
            </p>
          </div>

          <div className="panel">
            <div className="border-b border-line px-5 py-4">
              <h3 className="text-base font-semibold text-ink">Unit economics</h3>
              <p className="text-sm text-ink-muted">At current plans and the assumptions below.</p>
            </div>
            <dl className="divide-y divide-line text-sm">
              {[
                ["Revenue per click (EPC)", formatMoney(epc)],
                ["ARPU (paying)", paidCustomers > 0 ? formatMoney(arpu) : `${formatMoney(modelArpu)} (assumed)`],
                ["LTV at gross margin", ltv == null ? "—" : formatMoney(ltv)],
                ["Payback at " + formatMoney(ASSUMED_CAC) + " CAC", payback == null ? "—" : `${payback} months`],
                ["Break-even paying customers", breakEven == null ? "—" : String(breakEven)],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-4 px-5 py-3">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="panel p-5">
          <h3 className="text-base font-semibold text-ink">Assumptions used</h3>
          <p className="mt-1 text-sm text-ink-muted">Change these in src/lib/revenue-model.ts. Every figure below is derived from them.</p>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Click → purchase", `${(DEFAULT_ASSUMPTIONS.conversionRate * 100).toFixed(1)}%`],
              ["Average order value", formatMoney(DEFAULT_ASSUMPTIONS.averageOrderValue)],
              ["Commission", `${(DEFAULT_ASSUMPTIONS.commissionRate * 100).toFixed(1)}%`],
              ["Monthly churn", `${(DEFAULT_ASSUMPTIONS.monthlyChurn * 100).toFixed(1)}%`],
              ["Gross margin", `${(DEFAULT_ASSUMPTIONS.grossMargin * 100).toFixed(0)}%`],
              ["Fixed monthly cost", formatMoney(DEFAULT_ASSUMPTIONS.fixedMonthlyCosts)],
              ["Variable cost / customer", formatMoney(DEFAULT_ASSUMPTIONS.variableCostPerCustomer)],
              ["Assumed CAC", formatMoney(ASSUMED_CAC)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-line px-4 py-3">
                <div className="text-xs text-ink-muted">{label}</div>
                <div className="mt-1 font-medium text-ink">{value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="panel">
            <div className="border-b border-line px-5 py-4"><h3 className="text-base font-semibold text-ink">Affiliate scenarios (monthly clicks)</h3></div>
            <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Clicks</th><th>Est. GMV</th><th>Est. commission</th></tr></thead>
              <tbody>
                {scenarios.map((c) => {
                  const gmv = c * DEFAULT_ASSUMPTIONS.conversionRate * DEFAULT_ASSUMPTIONS.averageOrderValue;
                  return (
                    <tr key={c}>
                      <td>{c.toLocaleString()}</td>
                      <td>{formatMoney(gmv)}</td>
                      <td className="font-medium text-ink">{formatMoney(gmv * DEFAULT_ASSUMPTIONS.commissionRate)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>

          <div className="panel">
            <div className="border-b border-line px-5 py-4"><h3 className="text-base font-semibold text-ink">Subscription scenarios</h3></div>
            <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Paying customers</th><th>ARPU</th><th>MRR</th></tr></thead>
              <tbody>
                {customerScenarios.map((c) => (
                  <tr key={c}>
                    <td>{c.toLocaleString()}</td>
                    <td>{formatMoney(modelArpu)}</td>
                    <td className="font-medium text-ink">{formatMoney(c * modelArpu)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            <p className="border-t border-line px-5 py-3 text-xs text-ink-muted">
              ARPU defaults to the Pro price until at least one paying customer exists.
            </p>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}