import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getEnv } from "@/lib/env";
import { Shield, Globe, KeyRound, LayoutPanelLeft } from "lucide-react";
import { WorkspaceSwitcher } from "@/components/workspace-switcher";
import { VerifyEmailPanel } from "@/components/verify-email-panel";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requirePageUser();
  const env = getEnv();

  return (
    <DashboardShell user={user} title="Settings">
      <div className="space-y-6 max-w-4xl">
        <div>
          <p className="eyebrow">Account</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">Manage your profile, security posture, and environment context.</p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-6">
          <div className="flex items-center gap-2 text-base font-semibold text-ink"><Shield size={18} className="text-ink-muted" /> Profile</div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label className="label">Name</label>
              <input className="input" value={user.name} readOnly />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input" value={user.email} readOnly />
            </div>
            <div>
              <label className="label">Role</label>
              <input className="input capitalize" value={user.role} readOnly />
            </div>
            <div>
              <label className="label">User ID</label>
              <input className="input font-mono text-xs" value={user.id} readOnly />
            </div>
          </div>
          <p className="mt-4 text-xs text-ink-muted">Profile editing is a planned account-management enhancement. Current values are read-only for safety.</p>
        </div>

        <VerifyEmailPanel verified={Boolean(user.emailVerifiedAt)} email={user.email} />

        <div className="rounded-2xl border border-line bg-surface p-6">
          <div className="flex items-center gap-2 text-base font-semibold text-ink"><LayoutPanelLeft size={18} className="text-ink-muted" /> Workspace mode</div>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Shopping mode prioritises target prices and restocks. Reseller mode prioritises price movement, sourcing
            lists, and margin estimation. Your watchlists, observations, and alerts are shared across both modes.
          </p>
          <div className="mt-4 max-w-sm">
            <WorkspaceSwitcher mode={user.workspaceMode === "reseller" ? "reseller" : "shopping"} />
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-6">
          <div className="flex items-center gap-2 text-base font-semibold text-ink"><Globe size={18} className="text-ink-muted" /> Environment</div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label className="label">Application</label>
              <input className="input" value={env.APP_NAME} readOnly />
            </div>
            <div>
              <label className="label">Environment</label>
              <input className="input capitalize" value={env.NODE_ENV} readOnly />
            </div>
            <div>
              <label className="label">App URL</label>
              <input className="input font-mono text-xs" value={env.APP_URL} readOnly />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-warn/20 bg-warn-soft/40 p-6">
          <div className="flex items-center gap-2 text-base font-semibold text-ink"><KeyRound size={18} className="text-warn" /> Security roadmap</div>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Session-based auth is active, with single-use expiring password reset links (which also sign out other
            sessions) and email verification. MFA, login rate limiting, and account lockout remain before public launch.
          </p>
        </div>
      </div>
    </DashboardShell>
  );
}
