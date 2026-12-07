import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { plans, planEntitlements, subscriptions } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import { getEnv } from "@/lib/env";
import { Check, ExternalLink, CreditCard } from "lucide-react";

export const metadata = { title: "Billing" };

function formatEnt(key: string, raw: string) {
  let value: unknown = raw;
  try { value = JSON.parse(raw); } catch {}
  const labels: Record<string, string> = {
    max_products_total: "Tracked products", max_active_alert_rules: "Active alert rules", max_alerts_per_day: "Alerts per day",
    refresh_interval_minutes: "Monitoring interval", max_watchlists: "Watchlists", historical_days: "Price history",
    discord_enabled: "Discord alerts", api_access: "API access", advanced_filters: "Advanced filters",
    // Legacy keys kept so an un-migrated database still renders labels.
    tracked_products: "Tracked products", active_alerts: "Active alerts", monitoring_interval_minutes: "Monitoring interval",
    watchlists: "Watchlists", alert_history_days: "Alert history",
  };
  const label = labels[key] || key.replace(/_/g, " ");
  if (typeof value === "boolean") return { label, display: value ? "Included" : "Not included", included: !!value };
  if (key === "refresh_interval_minutes" || key === "monitoring_interval_minutes") return { label, display: `Every ${value} min`, included: true };
  if (key === "historical_days" || key === "alert_history_days") return { label, display: `${value} days`, included: true };
  return { label, display: String(value), included: true };
}

export default async function BillingPage() {
  const user = await requirePageUser();
  const db = getDb();
  const env = getEnv();

  const allPlans = await db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sortOrder));
  const ents = await db.select().from(planEntitlements);
  const entByPlan = new Map<string, { key: string; value: string }[]>();
  for (const e of ents) {
    const arr = entByPlan.get(e.planId) || [];
    arr.push({ key: e.key, value: e.value });
    entByPlan.set(e.planId, arr);
  }

  const sub = await db.select({ sub: subscriptions, plan: plans })
    .from(subscriptions).innerJoin(plans, eq(subscriptions.planId, plans.id))
    .where(eq(subscriptions.userId, user.id)).limit(1);
  const currentPlanId = sub[0]?.plan.id;
  const whopConfigured = !!env.NEXT_PUBLIC_WHOP_CHECKOUT_URL && !!env.WHOP_API_KEY && !!env.WHOP_WEBHOOK_SECRET;

  return (
    <DashboardShell user={user} title="Billing">
      <div className="space-y-6">
        <div className="max-w-2xl">
          <p className="eyebrow">Subscription</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">Manage your plan and entitlements. Billing is handled through the configured provider; entitlements are enforced server-side in RADAR.</p>
        </div>

        <div className={`rounded-2xl border p-5 sm:p-6 ${whopConfigured ? "border-success/20 bg-success-soft/40" : "border-warn/20 bg-warn-soft/40"}`}>
          <div className="flex items-start gap-3">
            <CreditCard size={18} className={whopConfigured ? "text-success mt-0.5" : "text-warn mt-0.5"} />
            <div>
              <div className="text-sm font-medium text-ink">{whopConfigured ? "Billing provider configured" : "Billing provider not fully configured"}</div>
              <p className="mt-1 text-sm text-ink-muted">
                {whopConfigured
                  ? "Whop checkout is configured. Plan upgrades can proceed through the billing provider."
                  : "Whop keys or checkout URL are missing. You can still review plans; checkout actions are disabled until configuration is complete."}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {allPlans.map((p) => {
            const ents = entByPlan.get(p.id) || [];
            const isCurrent = p.id === currentPlanId;
            const featured = p.code === "pro";
            return (
              <div key={p.id} className={`relative flex flex-col rounded-2xl border p-6 ${featured ? "border-ink bg-ink text-white shadow-lift" : "border-line bg-surface"}`}>
                {isCurrent && <div className="absolute -top-3 left-5 rounded-full bg-success px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">Current plan</div>}
                {!isCurrent && featured && <div className="absolute -top-3 left-5 rounded-full bg-signal px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">Popular</div>}
                <div className={`text-xs font-semibold uppercase tracking-[0.16em] ${featured ? "text-white/55" : "text-ink-muted"}`}>{p.code}</div>
                <h3 className={`mt-2 font-display text-3xl ${featured ? "text-white" : "text-ink"}`}>{p.name}</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className={`font-display text-4xl ${featured ? "text-white" : "text-ink"}`}>${p.monthlyPrice.toFixed(0)}</span>
                  <span className={`text-sm ${featured ? "text-white/55" : "text-ink-muted"}`}>/ month</span>
                </div>
                <p className={`mt-2 text-sm ${featured ? "text-white/65" : "text-ink-muted"}`}>{p.description}</p>
                <ul className="mt-6 flex-1 space-y-2.5">
                  {ents.map((e) => {
                    const { label, display, included } = formatEnt(e.key, e.value);
                    return (
                      <li key={e.key} className="flex items-start gap-2.5 text-sm">
                        <Check size={15} className={`mt-0.5 shrink-0 ${included ? (featured ? "text-signal" : "text-success") : "text-ink-muted/40"}`} />
                        <span className={featured ? "text-white/85" : "text-ink"}><span className={featured ? "text-white/55" : "text-ink-muted"}>{label}:</span> {display}</span>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-7">
                  {isCurrent ? (
                    <button className={`w-full btn ${featured ? "bg-white/10 text-white border border-white/20" : "btn-secondary"}`} disabled>Current plan</button>
                  ) : whopConfigured && env.NEXT_PUBLIC_WHOP_CHECKOUT_URL ? (
                    <a href={env.NEXT_PUBLIC_WHOP_CHECKOUT_URL} target="_blank" rel="noreferrer" className={`w-full ${featured ? "btn bg-white text-ink hover:bg-white/90" : "btn-primary"}`}>
                      Upgrade <ExternalLink size={14} />
                    </a>
                  ) : (
                    <button className={`w-full btn ${featured ? "bg-white/10 text-white/50 border border-white/10" : "btn-secondary"}`} disabled title="Whop not configured">
                      Awaiting billing config
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </DashboardShell>
  );
}