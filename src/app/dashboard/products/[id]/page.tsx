import { notFound } from "next/navigation";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { desc, eq, and } from "drizzle-orm";
import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { alerts, alertRules, priceHistory, productSources, products, watchlistItems, watchlists } from "@/db/schema";
import { AFFILIATE_DISCLOSURE, isSafeOutboundUrl } from "@/lib/affiliate";

export const metadata = { title: "Product Detail" };

function fmtPrice(v: number | null, currency = "USD") {
  if (v == null) return "—";
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(v); }
  catch { return `$${v.toFixed(2)}`; }
}

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const db = getDb();

  const [product] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!product) notFound();

  const [sources, history, rules, memberships, recentAlerts] = await Promise.all([
    db.select().from(productSources).where(eq(productSources.productId, id)).orderBy(desc(productSources.createdAt)),
    db.select().from(priceHistory).where(eq(priceHistory.productId, id)).orderBy(desc(priceHistory.observedAt)).limit(50),
    db.select().from(alertRules).where(and(eq(alertRules.productId, id), eq(alertRules.userId, user.id))).orderBy(desc(alertRules.createdAt)),
    db.select({ item: watchlistItems, watchlist: watchlists }).from(watchlistItems)
      .innerJoin(watchlists, eq(watchlistItems.watchlistId, watchlists.id))
      .where(and(eq(watchlistItems.productId, id), eq(watchlists.userId, user.id))),
    db.select().from(alerts).where(and(eq(alerts.productId, id), eq(alerts.userId, user.id))).orderBy(desc(alerts.createdAt)).limit(20),
  ]);

  return (
    <DashboardShell user={user} title={product.title} subtitle="Product detail, price history, sources, and alert rules.">
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div className="panel p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-signal">Product</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-ink">{product.title}</h2>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><span className="text-muted">Current price:</span> <span className="font-medium text-ink">{fmtPrice(product.currentPrice, product.currency)}</span></div>
              <div><span className="text-muted">Availability:</span> <span className="font-medium text-ink">{product.availabilityStatus}</span></div>
              <div><span className="text-muted">Active:</span> <span className="font-medium text-ink">{product.isActive ? "Yes" : "No"}</span></div>
              <div><span className="text-muted">Brand:</span> <span className="font-medium text-ink">{product.brand ?? "—"}</span></div>
              <div><span className="text-muted">Category:</span> <span className="font-medium text-ink">{product.category ?? "—"}</span></div>
              <div><span className="text-muted">Last checked:</span> <span className="font-medium text-ink">{product.lastCheckedAt ? new Date(product.lastCheckedAt).toLocaleString() : "—"}</span></div>
              <div><span className="text-muted">Last change:</span> <span className="font-medium text-ink">{product.lastChangeAt ? new Date(product.lastChangeAt).toLocaleString() : "—"}</span></div>
            </div>
            {product.canonicalUrl?.startsWith("demo://") ? (
              <p className="mt-4 inline-flex rounded-full border border-warn/20 bg-warn-soft px-3 py-1 text-xs text-warn">
                Demo fixture — simulated data, no retailer link
              </p>
            ) : isSafeOutboundUrl(product.canonicalUrl) ? (
              <div className="mt-4">
                <a
                  href={`/go/${product.id}?src=product_page`}
                  target="_blank"
                  rel="noreferrer nofollow sponsored"
                  className="btn btn-primary px-4 py-2 text-sm"
                >
                  View at retailer <ExternalLink size={14} />
                </a>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-ink-muted">{AFFILIATE_DISCLOSURE}</p>
              </div>
            ) : null}
          </div>

          <div className="panel p-5">
            <h3 className="font-display text-lg font-semibold">Watchlists & rules</h3>
            <div className="mt-4 space-y-4 text-sm">
              <div>
                <p className="text-muted">In watchlists</p>
                {memberships.length === 0 ? <p className="text-ink">None</p> : (
                  <ul className="mt-1 space-y-1">
                    {memberships.map((m) => (
                      <li key={m.item.id}><Link href={`/dashboard/watchlists/${m.watchlist.id}`} className="text-signal hover:underline">{m.watchlist.name}</Link></li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="text-muted">Alert rules</p>
                {rules.length === 0 ? <p className="text-ink">None</p> : (
                  <ul className="mt-1 space-y-1">
                    {rules.map((r) => (
                      <li key={r.id} className="text-ink">{r.ruleType.replaceAll("_", " ")} {r.threshold ? `@ ${r.threshold}` : ""} {r.isActive ? "" : "(off)"}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="border-b border-line px-5 py-4">
            <h3 className="font-display text-lg font-semibold">Price history</h3>
            <p className="text-sm text-muted">{history.length} observation{history.length === 1 ? "" : "s"}</p>
          </div>
          {history.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-muted">No observations yet. Run monitoring or record a manual update.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-canvas text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-5 py-3">Observed</th>
                    <th className="px-5 py-3">Price</th>
                    <th className="px-5 py-3">Availability</th>
                    <th className="px-5 py-3">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td className="px-5 py-3 text-muted whitespace-nowrap">{new Date(h.observedAt).toLocaleString()}</td>
                      <td className="px-5 py-3 font-medium">{fmtPrice(h.price, h.currency)}</td>
                      <td className="px-5 py-3">{h.availabilityStatus}</td>
                      <td className="px-5 py-3 text-muted font-mono text-xs">{h.sourceId ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="panel">
            <div className="border-b border-line px-5 py-4"><h3 className="font-display text-lg font-semibold">Sources</h3></div>
            <div className="divide-y divide-line">
              {sources.length === 0 ? <div className="px-5 py-8 text-sm text-muted">No sources.</div> : sources.map((s) => (
                <div key={s.id} className="px-5 py-4 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink">{s.sourceType}</span>
                    <span className={`badge ${s.isEnabled ? "badge-success" : ""}`}>{s.isEnabled ? "Enabled" : "Disabled"}</span>
                  </div>
                  <p className="text-xs text-muted truncate">{s.sourceUrl}</p>
                  <p className="text-xs text-muted">Last checked: {s.lastCheckedAt ? new Date(s.lastCheckedAt).toLocaleString() : "never"}{s.lastError ? ` · Error: ${s.lastError}` : ""}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="border-b border-line px-5 py-4"><h3 className="font-display text-lg font-semibold">Recent alerts</h3></div>
            <div className="divide-y divide-line">
              {recentAlerts.length === 0 ? <div className="px-5 py-8 text-sm text-muted">No alerts for this product.</div> : recentAlerts.map((a) => (
                <div key={a.id} className="px-5 py-4 text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`badge ${a.isRead ? "" : "badge-signal"}`}>{a.isRead ? "Read" : "New"}</span>
                    <span className="font-medium text-ink">{a.type.replaceAll("_", " ")}</span>
                  </div>
                  <p className="text-xs text-muted mt-1">{new Date(a.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}