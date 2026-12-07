import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageAdmin } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { alerts, users, products } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const metadata = { title: "Admin Alerts" };

export default async function AdminAlertsPage() {
  const user = await requirePageAdmin();
  const db = getDb();
  const rows = await db
    .select({
      alert: alerts,
      userEmail: users.email,
      productTitle: products.title,
    })
    .from(alerts)
    .leftJoin(users, eq(alerts.userId, users.id))
    .leftJoin(products, eq(alerts.productId, products.id))
    .orderBy(desc(alerts.createdAt))
    .limit(200);

  return (
    <DashboardShell user={user} title="Admin Alerts" subtitle="Cross-user alert visibility for verification and support.">
      <div className="panel">
        <div className="border-b border-line px-5 py-4">
          <p className="text-sm text-muted">{rows.length} recent alert{rows.length === 1 ? "" : "s"}</p>
        </div>
        {rows.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-muted">No alerts recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-canvas text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-3">Created</th>
                  <th className="px-5 py-3">User</th>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Message</th>
                  <th className="px-5 py-3">Read</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.alert.id}>
                    <td className="whitespace-nowrap px-5 py-3 text-muted">{new Date(r.alert.createdAt).toLocaleString()}</td>
                    <td className="px-5 py-3 text-muted">{r.userEmail ?? r.alert.userId}</td>
                    <td className="px-5 py-3">{r.productTitle ?? r.alert.productId ?? "—"}</td>
                    <td className="px-5 py-3">{r.alert.type.replaceAll("_", " ")}</td>
                    <td className="max-w-[320px] px-5 py-3 text-muted"><span className="block truncate" title={r.alert.message}>{r.alert.message}</span></td>
                    <td className="px-5 py-3">
                      <span className={`badge ${r.alert.isRead ? "badge-success" : "badge-neutral"}`}>{r.alert.isRead ? "Yes" : "No"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
