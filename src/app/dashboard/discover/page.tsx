import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { products, watchlistItems, watchlists } from "@/db/schema";
import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import DiscoverClient from "./discover-client";

export const metadata = { title: "Discover" };

type Props = { searchParams: Promise<{ q?: string; category?: string }> };

export default async function DiscoverPage({ searchParams }: Props) {
  const user = await requirePageUser();
  const { q, category } = await searchParams;
  const db = getDb();

  const tracked = await db
    .select({ productId: watchlistItems.productId })
    .from(watchlistItems)
    .where(eq(watchlistItems.userId, user.id));
  const trackedIds = tracked.map((t) => t.productId);

  // Only shared catalog products (no owner) or this user's own products are discoverable.
  const filters = [eq(products.isActive, true), or(isNull(products.createdBy), eq(products.createdBy, user.id))!];
  if (q && q.trim()) {
    filters.push(or(sql`lower(${products.title}) like ${"%" + q.trim().toLowerCase() + "%"}`, sql`lower(coalesce(${products.brand}, '')) like ${"%" + q.trim().toLowerCase() + "%"}`)!);
  }
  if (category && category !== "all") filters.push(eq(products.category, category));

  const catalog = await db
    .select()
    .from(products)
    .where(and(...filters))
    .orderBy(desc(products.updatedAt))
    .limit(60);

  const categories = await db
    .selectDistinct({ category: products.category })
    .from(products)
    .where(eq(products.isActive, true));

  const userWatchlists = await db
    .select({ id: watchlists.id, name: watchlists.name, isDefault: watchlists.isDefault })
    .from(watchlists)
    .where(eq(watchlists.userId, user.id))
    .orderBy(desc(watchlists.isDefault), watchlists.name);

  return (
    <DashboardShell
      user={user}
      title="Discover"
      subtitle="Find products to track. Only permitted sources are monitored automatically."
    >
      <DiscoverClient
        userId={user.id}
        mode={user.workspaceMode === "reseller" ? "reseller" : "shopping"}
        catalog={catalog.map((p) => ({
          id: p.id,
          title: p.title,
          brand: p.brand,
          category: p.category,
          imageUrl: p.imageUrl,
          currentPrice: p.currentPrice,
          currency: p.currency,
          availabilityStatus: p.availabilityStatus,
          canonicalUrl: p.canonicalUrl,
        }))}
        trackedIds={trackedIds}
        watchlists={userWatchlists}
        categories={categories.map((c) => c.category).filter((c): c is string => Boolean(c))}
        query={q ?? ""}
        category={category ?? "all"}
      />
    </DashboardShell>
  );
}
