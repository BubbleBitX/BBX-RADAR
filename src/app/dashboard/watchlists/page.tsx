import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { watchlists } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import WatchlistsClient from "./watchlists-client";

export const metadata = { title: "Watchlists" };

export default async function WatchlistsPage() {
  const user = await requirePageUser();
  const db = getDb();
  const rows = await db.select().from(watchlists).where(eq(watchlists.userId, user.id)).orderBy(desc(watchlists.createdAt));

  return (
    <DashboardShell user={user} title="Watchlists" subtitle="Organize monitored products, add manual items, and configure alerts.">
      <WatchlistsClient initial={rows.map((w) => ({
        id: w.id,
        name: w.name,
        description: w.description,
        isDefault: w.isDefault,
        createdAt: w.createdAt,
        updatedAt: w.updatedAt,
      }))} />
    </DashboardShell>
  );
}
