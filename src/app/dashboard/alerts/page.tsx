import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { alerts, products } from "@/db/schema";
import { and, count, desc, eq } from "drizzle-orm";
import AlertsClient from "./alerts-client";

export const metadata = { title: "Alerts" };

export default async function AlertsPage() {
  const user = await requirePageUser();
  const db = getDb();

  const rows = await db
    .select({
      id: alerts.id,
      type: alerts.type,
      severity: alerts.severity,
      title: alerts.title,
      message: alerts.message,
      payloadJson: alerts.payloadJson,
      isRead: alerts.isRead,
      createdAt: alerts.createdAt,
      productId: alerts.productId,
      productTitle: products.title,
    })
    .from(alerts)
    .leftJoin(products, eq(alerts.productId, products.id))
    .where(eq(alerts.userId, user.id))
    .orderBy(desc(alerts.createdAt))
    .limit(100);

  const [unread] = await db
    .select({ c: count() })
    .from(alerts)
    .where(and(eq(alerts.userId, user.id), eq(alerts.isRead, false)));

  return (
    <DashboardShell
      user={user}
      title="Alerts"
      subtitle="Price drops, restocks, and availability changes detected by your rules."
    >
      <AlertsClient
        initial={rows.map((a) => ({
          ...a,
          createdAt: a.createdAt.toISOString(),
        }))}
        unreadCount={unread?.c ?? 0}
      />
    </DashboardShell>
  );
}
