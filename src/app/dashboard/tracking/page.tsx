import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { products, watchlistItems, watchlists } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import TrackingClient from "./tracking-client";
import { RunMonitoringButton } from "@/components/run-monitoring-button";

export const metadata = { title: "My Tracking" };

export default async function TrackingPage() {
  const user = await requirePageUser();
  const db = getDb();

  const rows = await db
    .select({
      item: watchlistItems,
      product: products,
      watchlistName: watchlists.name,
    })
    .from(watchlistItems)
    .innerJoin(products, eq(watchlistItems.productId, products.id))
    .innerJoin(watchlists, eq(watchlistItems.watchlistId, watchlists.id))
    .where(eq(watchlistItems.userId, user.id))
    .orderBy(watchlistItems.priority, desc(watchlistItems.createdAt));

  const lists = await db
    .select({ id: watchlists.id, name: watchlists.name })
    .from(watchlists)
    .where(eq(watchlists.userId, user.id))
    .orderBy(watchlists.name);

  const pausedCount = rows.filter((r) => r.item.isPaused).length;

  return (
    <DashboardShell
      user={user}
      title="My Tracking"
      subtitle="Every product you track, across all watchlists."
      actions={<RunMonitoringButton label="Check now" />}
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted">Tracked</p>
          <p className="mt-1 font-display text-2xl">{rows.length}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted">Paused</p>
          <p className="mt-1 font-display text-2xl">{pausedCount}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wider text-muted">Watchlists</p>
          <p className="mt-1 font-display text-2xl">{lists.length}</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="panel px-6 py-14 text-center">
          <p className="text-sm font-medium text-ink">Nothing tracked yet</p>
          <p className="mt-1 text-sm text-muted">Add a product from a watchlist or from Discover.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Link href="/dashboard/discover" className="btn btn-primary">Browse Discover</Link>
            <Link href="/dashboard/watchlists" className="btn btn-secondary">Open watchlists</Link>
          </div>
        </div>
      ) : (
        <TrackingClient
          initial={rows.map((r) => ({
            id: r.item.id,
            watchlistId: r.item.watchlistId,
            watchlistName: r.watchlistName,
            productId: r.item.productId,
            title: r.product.title,
            brand: r.product.brand,
            currentPrice: r.product.currentPrice,
            currency: r.product.currency,
            availabilityStatus: r.product.availabilityStatus,
            lastCheckedAt: r.product.lastCheckedAt ? r.product.lastCheckedAt.toISOString() : null,
            lastChangeAt: r.product.lastChangeAt ? r.product.lastChangeAt.toISOString() : null,
            desiredPrice: r.item.desiredPrice,
            notes: r.item.notes,
            priority: r.item.priority,
            isPaused: r.item.isPaused,
          }))}
          watchlists={lists}
        />
      )}
    </DashboardShell>
  );
}
