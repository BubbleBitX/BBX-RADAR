import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageAdmin } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { products } from "@/db/schema";
import { desc } from "drizzle-orm";

export const metadata = { title: "Admin products" };

export default async function AdminProductsPage() {
  const user = await requirePageAdmin();
  const db = getDb();
  const rows = await db.select().from(products).orderBy(desc(products.createdAt)).limit(50);

  return (
    <DashboardShell user={user} title="Products">
      <div className="space-y-6">
        <div className="max-w-2xl">
          <p className="eyebrow">Administration</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">Products tracked across sources. Product records are created by ingestion and monitoring workflows.</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface">
          {rows.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-ink-muted">No products in the database yet. Seed data or ingestion pipelines will populate this view.</div>
          ) : (
            <div className="table-shell border-0 rounded-2xl">
              <table className="table-base">
                <thead><tr><th>Product</th><th>Brand</th><th>Category</th><th>Status</th></tr></thead>
                <tbody>
                  {rows.map((p: Record<string, unknown>) => (
                    <tr key={String(p.id)}>
                      <td className="font-medium text-ink">{String(p.title ?? p.name ?? "—")}</td>
                      <td className="text-ink-muted">{p.brand != null ? String(p.brand) : "—"}</td>
                      <td className="text-ink-muted">{p.category != null ? String(p.category) : "—"}</td>
                      <td><span className={`badge ${p.isActive === true ? "badge-success" : "badge-neutral"}`}>{p.isActive === true ? "Active" : "Inactive"}</span></td>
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
