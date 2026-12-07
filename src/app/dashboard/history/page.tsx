import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { alerts } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { History } from "lucide-react";

export const metadata = { title: "History" };

export default async function HistoryPage() {
  const user = await requirePageUser();
  const db = getDb();
  const rows = await db.select().from(alerts).where(eq(alerts.userId, user.id)).orderBy(desc(alerts.createdAt)).limit(100);

  return (
    <DashboardShell user={user} title="History">
      <div className="space-y-6">
        <div className="max-w-2xl">
          <p className="eyebrow">Signal history</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">A record of alerts and signal events over time. Use history to understand patterns, validate rules, and review what RADAR caught.</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface">
          {rows.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface-alt text-ink-muted"><History size={20} /></div>
              <h2 className="mt-4 text-base font-semibold text-ink">No history yet</h2>
              <p className="mt-1 text-sm text-ink-muted">Alert and signal history will appear here as your watchlists generate activity.</p>
            </div>
          ) : (
            <div className="table-shell border-0 rounded-2xl">
              <table className="table-base">
                <thead><tr><th>Event</th><th>Type</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  {rows.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <div className="font-medium text-ink">{a.title || "—"}</div>
                        <div className="text-sm text-ink-muted max-w-lg">{a.message || "—"}</div>
                      </td>
                      <td><span className="badge badge-neutral">{(a.type || "").replace(/_/g, " ")}</span></td>
                      <td>
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${((a as Record<string, unknown>).status as string) === "sent" || ((a as Record<string, unknown>).status as string) === "delivered" ? "text-success" : ((a as Record<string, unknown>).status as string) === "failed" ? "text-danger" : "text-warn"}`}>
                          {((a as Record<string, unknown>).status as string) || "pending"}
                        </span>
                      </td>
                      <td className="text-sm text-ink-muted whitespace-nowrap">{new Date(a.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
