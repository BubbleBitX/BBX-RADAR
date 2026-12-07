import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageAdmin } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { users, products, alerts, subscriptions, integrationConfigs } from "@/db/schema";
import { count } from "drizzle-orm";
import { Users, Package, Bell, CreditCard, Plug, ShieldCheck } from "lucide-react";

export const metadata = { title: "Admin overview" };

export default async function AdminPage() {
  const user = await requirePageAdmin();
  const db = getDb();
  const [[u], [p], [a], [s], [i]] = await Promise.all([
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(products),
    db.select({ value: count() }).from(alerts),
    db.select({ value: count() }).from(subscriptions),
    db.select({ value: count() }).from(integrationConfigs),
  ]);

  const cards = [
    { label: "Users", value: u?.value ?? 0, icon: Users },
    { label: "Products", value: p?.value ?? 0, icon: Package },
    { label: "Alerts", value: a?.value ?? 0, icon: Bell },
    { label: "Subscriptions", value: s?.value ?? 0, icon: CreditCard },
    { label: "Integrations", value: i?.value ?? 0, icon: Plug },
  ];

  return (
    <DashboardShell user={user} title="Admin overview">
      <div className="space-y-6">
        <div className="max-w-2xl">
          <p className="eyebrow">Administration</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">System-wide visibility across users, products, alerts, subscriptions, and integrations. Admin actions should be audited and role-gated.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {cards.map((c) => (
            <div key={c.label} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex items-center justify-between">
                <div className="text-sm text-ink-muted">{c.label}</div>
                <c.icon size={17} className="text-ink-muted" strokeWidth={1.8} />
              </div>
              <div className="mt-3 font-display text-4xl text-ink">{c.value}</div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-warn/20 bg-warn-soft/40 p-6">
          <div className="flex items-center gap-2 text-sm font-medium text-ink"><ShieldCheck size={16} className="text-warn" /> Admin scope note</div>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            This foundation includes role-gated admin access and integration visibility. Full admin workflows (user management, audit logs, job controls, plan editing) should be expanded before commercial launch. See <code className="font-mono text-xs bg-surface px-1.5 py-0.5 rounded border border-line">docs/LAUNCH_CHECKLIST.md</code> and <code className="font-mono text-xs bg-surface px-1.5 py-0.5 rounded border border-line">docs/REAL_WORLD_GAPS.md</code>.
          </p>
        </div>
      </div>
    </DashboardShell>
  );
}
