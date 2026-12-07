import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { priceHistory, products, watchlistItems } from "@/db/schema";
import { asc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { formatMoney, formatPercent, pctChange } from "@/lib/format";
import { RunMonitoringButton } from "@/components/run-monitoring-button";
import { MarginCalculator } from "./margin-calculator";
import { ArrowDownRight, ArrowUpRight, RotateCcw, Target } from "lucide-react";

export const metadata = { title: "Opportunities" };

export default async function OpportunitiesPage() {
  const user = await requirePageUser();
  const db = getDb();
  const reseller = user.workspaceMode === "reseller";

  const tracked = await db
    .select({
      productId: watchlistItems.productId,
      desiredPrice: watchlistItems.desiredPrice,
      isPaused: watchlistItems.isPaused,
      notes: watchlistItems.notes,
    })
    .from(watchlistItems)
    .where(eq(watchlistItems.userId, user.id));
  const ids = tracked.map((t) => t.productId);
  const trackedByProduct = new Map(tracked.map((t) => [t.productId, t]));

  const rows = ids.length ? await db.select().from(products).where(inArray(products.id, ids)) : [];
  const history = ids.length
    ? await db
        .select({ productId: priceHistory.productId, price: priceHistory.price, availability: priceHistory.availabilityStatus, observedAt: priceHistory.observedAt })
        .from(priceHistory)
        .where(inArray(priceHistory.productId, ids))
        .orderBy(asc(priceHistory.observedAt))
    : [];

  const seriesByProduct = new Map<string, { price: number; availability: string; observedAt: Date }[]>();
  for (const h of history) {
    const list = seriesByProduct.get(h.productId) ?? [];
    list.push({ price: h.price, availability: h.availability, observedAt: h.observedAt });
    seriesByProduct.set(h.productId, list);
  }

  const atTarget = [];
  const drops = [];
  const restocks = [];

  for (const product of rows) {
    const item = trackedByProduct.get(product.id);
    if (!item || item.isPaused) continue;
    const series = seriesByProduct.get(product.id) ?? [];
    const last = series[series.length - 1];
    const prev = series[series.length - 2];

    if (item.desiredPrice !== null && product.currentPrice !== null && product.currentPrice <= item.desiredPrice) {
      atTarget.push({ product, desiredPrice: item.desiredPrice, currentPrice: product.currentPrice });
    }
    if (last && prev) {
      const change = pctChange(last.price, prev.price);
      if (change !== null && change < 0) {
        drops.push({ product, from: prev.price, to: last.price, change });
      }
      if (prev.availability !== "in_stock" && last.availability === "in_stock") {
        restocks.push({ product, previous: prev.availability, observedAt: last.observedAt });
      }
    }
  }

  drops.sort((a, b) => a.change - b.change);
  const biggest = drops.slice(0, 6);
  const suggestedResale = biggest[0]?.product.currentPrice ?? rows[0]?.currentPrice ?? null;

  return (
    <DashboardShell
      user={user}
      title="Opportunities"
      subtitle={
        reseller
          ? "Sourcing and resale candidates based on recorded observations — not predictions."
          : "Products at your target price, recent drops, and restocks from your watchlists."
      }
      actions={<RunMonitoringButton label="Refresh" />}
    >
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <section className="panel">
            <div className="flex items-center gap-2 border-b border-line px-5 py-4">
              <Target size={16} className="text-signal" />
              <div>
                <h2 className="font-display text-lg font-semibold">At your target price</h2>
                <p className="text-sm text-muted">Current observed price is at or below the target you set.</p>
              </div>
            </div>
            {atTarget.length === 0 ? (
              <p className="px-5 py-8 text-sm text-muted">No tracked product is at its target price right now.</p>
            ) : (
              <ul className="divide-y divide-line">
                {atTarget.map(({ product, desiredPrice, currentPrice }) => (
                  <li key={product.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <Link href={`/dashboard/products/${product.id}`} className="truncate text-sm font-medium text-ink hover:text-signal">
                        {product.title}
                      </Link>
                      <p className="text-xs text-muted">Target {formatMoney(desiredPrice, product.currency)}</p>
                    </div>
                    <span className="badge badge-success">{formatMoney(currentPrice, product.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel">
            <div className="flex items-center gap-2 border-b border-line px-5 py-4">
              <ArrowDownRight size={16} className="text-success" />
              <div>
                <h2 className="font-display text-lg font-semibold">Biggest recorded drops</h2>
                <p className="text-sm text-muted">Comparing the two latest observations per product.</p>
              </div>
            </div>
            {biggest.length === 0 ? (
              <p className="px-5 py-8 text-sm text-muted">No drops recorded yet. Run monitoring to build history.</p>
            ) : (
              <ul className="divide-y divide-line">
                {biggest.map((d) => (
                  <li key={d.product.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <Link href={`/dashboard/products/${d.product.id}`} className="truncate text-sm font-medium text-ink hover:text-signal">
                        {d.product.title}
                      </Link>
                      <p className="text-xs text-muted">
                        {formatMoney(d.from, d.product.currency)} → {formatMoney(d.to, d.product.currency)}
                      </p>
                    </div>
                    <span className="badge badge-success">{formatPercent(d.change)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel">
            <div className="flex items-center gap-2 border-b border-line px-5 py-4">
              <RotateCcw size={16} className="text-info" />
              <div>
                <h2 className="font-display text-lg font-semibold">Restocked</h2>
                <p className="text-sm text-muted">Availability moved back to in stock on the latest observation.</p>
              </div>
            </div>
            {restocks.length === 0 ? (
              <p className="px-5 py-8 text-sm text-muted">No restocks recorded yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {restocks.map((r) => (
                  <li key={r.product.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <Link href={`/dashboard/products/${r.product.id}`} className="truncate text-sm font-medium text-ink hover:text-signal">
                      {r.product.title}
                    </Link>
                    <span className="text-xs text-muted">{r.observedAt.toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <MarginCalculator suggestedResale={suggestedResale} />

          <section className="panel p-5">
            <div className="flex items-center gap-2">
              <ArrowUpRight size={16} className="text-ink-muted" />
              <h2 className="font-display text-base font-semibold">What this means</h2>
            </div>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li>• Opportunities are derived only from recorded observations and the targets you set.</li>
              <li>• A missing observation is shown as missing — never filled with an estimate.</li>
              <li>• Demo fixtures are labelled. They are not market data.</li>
              <li>• Resale assumptions are yours; RADAR does not promise demand or profit.</li>
            </ul>
          </section>
        </div>
      </div>
    </DashboardShell>
  );
}
