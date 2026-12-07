import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageAdmin } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { desc } from "drizzle-orm";

export const metadata = { title: "Admin users" };

export default async function AdminUsersPage() {
  const user = await requirePageAdmin();
  const db = getDb();
  const rows = await db.select({ id: users.id, name: users.name, email: users.email, role: users.role, createdAt: users.createdAt }).from(users).orderBy(desc(users.createdAt)).limit(50);

  return (
    <DashboardShell user={user} title="Users">
      <div className="space-y-6">
        <div className="max-w-2xl">
          <p className="eyebrow">Administration</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">User accounts and roles. Full user management workflows should include audit logging before production launch.</p>
        </div>
        <div className="table-shell">
          <table className="table-base">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-medium text-ink">{r.name}</td>
                  <td className="text-ink-muted">{r.email}</td>
                  <td><span className={`badge ${r.role === "admin" ? "badge-signal" : "badge-neutral"}`}>{r.role}</span></td>
                  <td className="text-ink-muted whitespace-nowrap">{new Date(r.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
