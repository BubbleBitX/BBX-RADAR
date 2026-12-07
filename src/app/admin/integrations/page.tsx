import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageAdmin } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { integrationConfigs } from "@/db/schema";
import { asc } from "drizzle-orm";
import { getAdapterRegistry } from "@/lib/api";
import { Plug } from "lucide-react";

export const metadata = { title: "Admin integrations" };

function statusClass(status: string) {
  const s = status.toLowerCase();
  if (s === "connected" || s === "active" || s === "configured") return "badge-success";
  if (s === "awaiting_credentials" || s === "pending" || s === "not_implemented" || s === "not_configured") return "badge-warn";
  if (s === "error" || s === "failed") return "badge-danger";
  return "badge-neutral";
}

export default async function AdminIntegrationsPage() {
  const user = await requirePageAdmin();
  const db = getDb();
  const configs = await db.select({
    id: integrationConfigs.id,
    provider: integrationConfigs.provider,
    displayName: integrationConfigs.displayName,
    status: integrationConfigs.status,
    configStatus: integrationConfigs.configStatus,
    healthStatus: integrationConfigs.healthStatus,
    purpose: integrationConfigs.purpose,
    updatedAt: integrationConfigs.updatedAt,
  }).from(integrationConfigs).orderBy(asc(integrationConfigs.displayName));
  const registry = getAdapterRegistry();

  return (
    <DashboardShell user={user} title="Integrations">
      <div className="space-y-8">
        <div className="max-w-2xl">
          <p className="eyebrow">System integrations</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">Integration configuration and health status. Secrets are managed server-side and never exposed in this view.</p>
        </div>

        <section>
          <h2 className="text-base font-semibold text-ink mb-4">Configured integrations</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {configs.map((c) => (
              <div key={c.id} className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-surface-alt text-ink-muted"><Plug size={18} /></div>
                    <div>
                      <div className="font-medium text-ink">{c.displayName}</div>
                      <div className="text-xs font-mono text-ink-muted">{c.provider}</div>
                    </div>
                  </div>
                  <span className={`badge ${statusClass(c.status)}`}>{c.status.replace(/_/g, " ")}</span>
                </div>
                <p className="mt-3 text-sm text-ink-muted">{c.purpose}</p>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-ink-muted text-xs">Config</dt><dd className="text-ink">{c.configStatus?.replace(/_/g, " ") || "—"}</dd></div>
                  <div><dt className="text-ink-muted text-xs">Health</dt><dd className="text-ink">{c.healthStatus?.replace(/_/g, " ") || "—"}</dd></div>
                  <div className="col-span-2"><dt className="text-ink-muted text-xs">Updated</dt><dd className="text-ink">{new Date(c.updatedAt).toLocaleString()}</dd></div>
                </dl>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink mb-4">Adapter registry</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {registry.map((r) => (
              <div key={r.key} className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-ink">{r.name}</div>
                    <div className="text-xs font-mono text-ink-muted">{r.key}</div>
                  </div>
                  <span className={`badge ${statusClass(r.status)}`}>{r.status.replace(/_/g, " ")}</span>
                </div>
                <p className="mt-3 text-sm text-ink-muted">{r.description}</p>
                <dl className="mt-4 space-y-2 text-sm">
                  <div><dt className="text-xs text-ink-muted">Required env</dt><dd className="text-ink font-mono text-xs">{r.requiredEnv.length ? r.requiredEnv.join(", ") : "None"}</dd></div>
                  {r.approvalRequirements && <div><dt className="text-xs text-ink-muted">Approval</dt><dd className="text-ink-muted">{r.approvalRequirements}</dd></div>}
                </dl>
              </div>
            ))}
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
