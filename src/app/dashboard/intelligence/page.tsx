import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { priceHistory, products, watchlistItems } from "@/db/schema";
import { asc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { Sparkline } from "@/components/sparkline";
import { formatMoney, formatPercent, pctChange } from "@/lib/format";
import { RunMonitoringButton } from "@/components/run-monitoring-button";

export const metadata = { title: "Price Intelligence" };

export default async function IntelligencePage() {
  const user = await requirePageUser();
  const db = getDb();

  const tracked = await db
    .select({ productId: watchlistItems.productId, paused: watchlistItems.isPaused })
    .from(watchlistItems)
    .where(eq(watchlistItems.userId, user.id));
  const ids = tracked.map((t) => t.productId);

  const rows = ids.length ? await db.select().from(products).where(inArray(products.id, ids)) : [];
  const history = ids.length
    ? await db
        .select({
          productId: priceHistory.productId,
          price: priceHistory.price,
          observedAt: priceHistory.observedAt,
        })
        .from(priceHistory)
        .where(inArray(priceHistory.productId, ids))
        .orderBy(asc(priceHistory.observedAt))
    : [];

  const byProduct = new Map<string, number[]>();
  for (const h of history) {
    const list = byProduct.get(h.productId) ?? [];
    list.push(h.price);
    byProduct.set(h.productId, list);
  }

  const stats = rows.map((p) => {
    const series = (byProduct.get(p.id) ?? []).slice(-30);
    const current = p.currentPrice ?? (series.length ? series[series.length - 1] : null);
    const previous = series.length > 1 ? series[series.length - 2] : null;
    const min = series.length ? Math.min(...series) : null;
    const max = series.length ? Math.max(...series) : null;
    return {
      product: p,
      series,
      current,
      previous,
      changePct: pctChange(current, previous),
      min,
      max,
      observations: series.length,
      rangePct: min !== null && max !== null && max > 0 ? ((max - min) / max) * 100 : null,
    };
  });

  const withChange = stats.filter((s) => s.changePct !== null);
  const drops = withChange.filter((s) => (s.changePct ?? 0) < 0);
  const avgChange = withChange.length
    ? withChange.reduce((acc, s) => acc + (s.changePct ?? 0), 0) / withChange.length
    : null;

  return (
    <DashboardShell
      user={user}
      title="Price Intelligence"
      subtitle="Observed price movement from recorded monitoring runs. No estimated or fabricated prices."
      actions={<RunMonitoringButton label="Refresh observations" />}
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted">Products observed</p>
          <p className="mt-1 font-display text-2xl">{stats.filter((s) => s.observations > 0).length}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted">Latest-period drops</p>
          <p className="mt-1 font-display text-2xl">{drops.length}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted">Average change</p>
          <p className="mt-1 font-display text-2xl">{formatPercent(avgChange)}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted">Paused tracking</p>
          <p className="mt-1 font-display text-2xl">{tracked.filter((t) => t.paused).length}</p>
        </div>
      </div>

      {stats.length === 0 ? (
        <div className="panel px-6 py-14 text-center">
          <p className="text-sm font-medium text-ink">No observations yet</p>
          <p className="mt-1 text-sm text-muted">
            Track a product and run monitoring to build a real observation history.
          </p>
          <Link href="/dashboard/discover" className="btn btn-primary mt-4">Find products</Link>
        </div>
      ) : (
        <div className="table-shell">
          <table className="table-base">
            <thead>
              <tr>
                <th>Product</th>
                <th>Trend</th>
                <th>Current</th>
                <th>Change</th>
                <th>Range</th>
                <th>Observations</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((s) => (
                <tr key={s.product.id}>
                  <td>
                    <Link href={`/dashboard/products/${s.product.id}`} className="font-medium text-ink hover:text-signal">
                      {s.product.title}
                    </Link>
                    <div className="text-xs text-muted">{[s.product.brand, s.product.category].filter(Boolean).join(" · ") || "—"}</div>
                  </td>
                  <td><Sparkline values={s.series.slice(-16)} /></td>
                  <td className="font-medium">{formatMoney(s.current, s.product.currency)}</td>
                  <td className={(s.changePct ?? 0) < 0 ? "text-success" : (s.changePct ?? 0) > 0 ? "text-danger" : "text-muted"}>
                    {formatPercent(s.changePct)}
                  </td>
                  <td className="text-sm text-muted">
                    {s.min !== null && s.max !== null ? `${formatMoney(s.min, s.product.currency)} – ${formatMoney(s.max, s.product.currency)}` : "—"}
                    {s.rangePct !== null && <div className="text-xs">{s.rangePct.toFixed(1)}% spread</div>}
                  </td>
                  <td className="text-sm text-muted">{s.observations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-4 text-xs text-muted">
        Change compares the two most recent recorded observations. A monitoring failure is never recorded as a price
        movement or an out-of-stock event.
      </p>
    </DashboardShell>
  );
}
