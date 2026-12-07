import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageAdmin } from "@/lib/auth-server";

export const metadata = { title: "Admin retailers" };

export default async function AdminRetailersPage() {
  const user = await requirePageAdmin();
  return (
    <DashboardShell user={user} title="Retailers">
      <div className="space-y-6">
        <div className="max-w-2xl">
          <p className="eyebrow">Administration</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">This admin section is scaffolded in the RADAR design system. Data management workflows for retailers should be wired to audited server actions before production launch.</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center text-sm text-ink-muted">
          Retailers management interface is ready for data wiring.
        </div>
      </div>
    </DashboardShell>
  );
}
