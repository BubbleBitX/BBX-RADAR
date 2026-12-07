import { notFound } from "next/navigation";
import { and, desc, eq, inArray } from "drizzle-orm";
import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { watchlists, watchlistItems, products, alertRules } from "@/db/schema";
import WatchlistDetailClient from "./watchlist-detail-client";

export const metadata = { title: "Watchlist" };

type Props = { params: Promise<{ id: string }> };

export default async function WatchlistDetailPage({ params }: Props) {
  const user = await requirePageUser();
  const { id } = await params;
  const db = getDb();

  const [wl] = await db
    .select()
    .from(watchlists)
    .where(and(eq(watchlists.id, id), eq(watchlists.userId, user.id)))
    .limit(1);
  if (!wl) notFound();

  const rows = await db
    .select({ item: watchlistItems, product: products })
    .from(watchlistItems)
    .innerJoin(products, eq(watchlistItems.productId, products.id))
    .where(eq(watchlistItems.watchlistId, id))
    .orderBy(watchlistItems.priority, desc(watchlistItems.createdAt));

  const allWatchlists = await db
    .select({ id: watchlists.id, name: watchlists.name, isDefault: watchlists.isDefault })
    .from(watchlists)
    .where(eq(watchlists.userId, user.id))
    .orderBy(desc(watchlists.isDefault), watchlists.name);

  const productIds = rows.map((r) => r.product.id);
  const rules = productIds.length
    ? await db
        .select()
        .from(alertRules)
        .where(and(eq(alertRules.userId, user.id), inArray(alertRules.productId, productIds)))
        .orderBy(desc(alertRules.createdAt))
    : [];

  return (
    <DashboardShell user={user} title={wl.name} subtitle="Products, pause controls, and alert rules.">
      <WatchlistDetailClient
        watchlist={{ id: wl.id, name: wl.name, description: wl.description, isDefault: wl.isDefault }}
        allWatchlists={allWatchlists}
        items={rows.map((r) => ({
          ...r.item,
          createdAt: r.item.createdAt.toISOString(),
          product: r.product,
        }))}
        rules={rules.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
      />
    </DashboardShell>
  );
}
