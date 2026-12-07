import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { integrationConfigs } from "@/db/schema";
import { asc } from "drizzle-orm";
import { Plug, CheckCircle2, AlertCircle, Clock } from "lucide-react";

export const metadata = { title: "Integrations" };

function statusMeta(status: string) {
  const s = status.toLowerCase();
  if (s === "connected" || s === "active" || s === "configured") return { label: status.replace(/_/g, " "), className: "badge-success", icon: CheckCircle2 };
  if (s === "awaiting_credentials" || s === "pending" || s === "not_implemented" || s === "not_configured") return { label: status.replace(/_/g, " "), className: "badge-warn", icon: Clock };
  if (s === "error" || s === "failed") return { label: status.replace(/_/g, " "), className: "badge-danger", icon: AlertCircle };
  return { label: status.replace(/_/g, " "), className: "badge-neutral", icon: Plug };
}

export default async function DashboardIntegrationsPage() {
  const user = await requirePageUser();
  const db = getDb();
  const configs = await db.select({
    id: integrationConfigs.id,
    provider: integrationConfigs.provider,
    displayName: integrationConfigs.displayName,
    status: integrationConfigs.status,
    configStatus: integrationConfigs.configStatus,
    purpose: integrationConfigs.purpose,
    updatedAt: integrationConfigs.updatedAt,
  }).from(integrationConfigs).orderBy(asc(integrationConfigs.displayName));

  return (
    <DashboardShell user={user} title="Integrations">
      <div className="space-y-6">
        <div className="max-w-2xl">
          <p className="eyebrow">Delivery & connections</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">Integration status for alert delivery and external services. Credentials are managed server-side; this view shows configuration state without exposing secrets.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {configs.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center md:col-span-2">
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface-alt text-ink-muted"><Plug size={20} /></div>
              <h2 className="mt-4 text-base font-semibold text-ink">No integrations configured</h2>
              <p className="mt-1 text-sm text-ink-muted">Integration configurations will appear here once the system is set up.</p>
            </div>
          ) : configs.map((c) => {
            const meta = statusMeta(c.status);
            const Icon = meta.icon;
            return (
              <div key={c.id} className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-surface-alt text-ink-muted"><Plug size={18} /></div>
                    <div>
                      <h3 className="text-base font-semibold text-ink">{c.displayName}</h3>
                      <p className="text-xs text-ink-muted font-mono">{c.provider}</p>
                    </div>
                  </div>
                  <span className={`badge ${meta.className}`}><Icon size={12} className="mr-1" /> {meta.label}</span>
                </div>
                <p className="mt-4 text-sm text-ink-muted">{c.purpose}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-ink-muted">
                  <span>Config: {c.configStatus?.replace(/_/g, " ") || "unknown"}</span>
                  <span>Updated {new Date(c.updatedAt).toLocaleString()}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </DashboardShell>
  );
}
