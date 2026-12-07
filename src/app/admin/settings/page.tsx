import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageAdmin } from "@/lib/auth-server";
import { getEnv } from "@/lib/env";
import { emailStatus } from "@/lib/email";

export const metadata = { title: "Admin settings" };

export default async function AdminSettingsPage() {
  const user = await requirePageAdmin();
  const env = getEnv();
  const email = emailStatus();

  const rows = [
    { label: "App name", value: env.APP_NAME },
    { label: "App URL", value: env.APP_URL },
    { label: "Environment", value: env.NODE_ENV },
    { label: "Whop configured", value: !!env.WHOP_API_KEY ? "Yes" : "No" },
    { label: "Discord configured", value: !!env.DISCORD_BOT_TOKEN ? "Yes" : "No" },
    { label: "Email provider", value: email.provider ?? "none" },
    { label: "Email ready", value: email.configured ? "Yes" : "No" },
    { label: "Email sender", value: email.from },
  ];

  return (
    <DashboardShell user={user} title="System settings">
      <div className="space-y-6 max-w-4xl">
        <div className="max-w-2xl">
          <p className="eyebrow">Administration</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">Read-only environment and configuration overview. Secrets are never displayed; only configuration presence is surfaced.</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface overflow-hidden">
          <table className="table-base min-w-full">
            <thead><tr><th>Setting</th><th>Value</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <td className="font-medium text-ink">{r.label}</td>
                  <td className="text-ink-muted font-mono text-xs">{r.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
