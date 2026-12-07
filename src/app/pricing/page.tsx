import Link from "next/link";
import { Check } from "lucide-react";
import { getDb } from "@/db/client";
import { plans, planEntitlements } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import { PublicShell } from "@/components/public-shell";

export const metadata = { title: "Pricing" };

function formatEnt(key: string, raw: string) {
  let value: unknown = raw;
  try { value = JSON.parse(raw); } catch {}
  const labels: Record<string, string> = {
    tracked_products: "Tracked products",
    active_alerts: "Active alerts",
    monitoring_interval_minutes: "Monitoring interval",
    watchlists: "Watchlists",
    regions: "Regions",
    alert_history_days: "Alert history",
    discord_enabled: "Discord alerts",
    advanced_filters: "Advanced filters",
  };
  const label = labels[key] || key.replace(/_/g, " ");
  if (typeof value === "boolean") return { label, display: value ? "Included" : "Not included", included: !!value };
  if (key === "monitoring_interval_minutes") return { label, display: `Every ${value} min`, included: true };
  if (key === "alert_history_days") return { label, display: `${value} days`, included: true };
  return { label, display: String(value), included: true };
}

export default async function PricingPage() {
  let allPlans: typeof plans.$inferSelect[] = [];
  const entByPlan = new Map<string, { key: string; value: string }[]>();
  try {
    const db = getDb();
    allPlans = await db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sortOrder));
    const ents = await db.select().from(planEntitlements);
    for (const e of ents) {
      const arr = entByPlan.get(e.planId) || [];
      arr.push({ key: e.key, value: e.value });
      entByPlan.set(e.planId, arr);
    }
  } catch { /* db unavailable */ }

  return (
    <PublicShell>
      <section className="section-pad border-b border-line">
        <div className="container-wide">
          <div className="mx-auto max-w-3xl text-center">
            <p className="eyebrow justify-center before:hidden"><span className="inline-block h-px w-5 bg-signal mr-2" />Pricing</p>
            <h1 className="display-1 mt-4 font-normal">Plans that scale with <span className="italic text-signal">your signal.</span></h1>
            <p className="body-lead mt-5">Start free, upgrade when you need more tracked products, faster intervals, or advanced alert delivery. Limits are enforced server-side.</p>
          </div>

          <div className="mt-14 grid gap-4 lg:grid-cols-3">
            {allPlans.length === 0 ? (
              <div className="panel p-8 text-center text-sm text-ink-muted lg:col-span-3">Plans are loaded from the database. Run the seed script to populate pricing.</div>
            ) : allPlans.map((p) => {
              const ents = entByPlan.get(p.id) || [];
              const featured = p.code === "pro";
              return (
                <div key={p.id} className={`relative flex flex-col rounded-2xl border p-6 sm:p-8 ${featured ? "border-ink bg-ink text-white shadow-lift" : "border-line bg-surface"}`}>
                  {featured && <div className="absolute -top-3 left-6 rounded-full bg-signal px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">Most popular</div>}
                  <div className={`text-xs font-semibold uppercase tracking-[0.16em] ${featured ? "text-white/55" : "text-ink-muted"}`}>{p.code}</div>
                  <h2 className={`mt-2 font-display text-3xl ${featured ? "text-white" : "text-ink"}`}>{p.name}</h2>
                  <p className={`mt-2 text-sm ${featured ? "text-white/65" : "text-ink-muted"}`}>{p.description}</p>
                  <div className="mt-6 flex items-baseline gap-1">
                    <span className={`font-display text-5xl ${featured ? "text-white" : "text-ink"}`}>${p.monthlyPrice.toFixed(0)}</span>
                    <span className={`text-sm ${featured ? "text-white/55" : "text-ink-muted"}`}>/ month</span>
                  </div>
                  <ul className="mt-8 flex-1 space-y-3">
                    {ents.map((e: { key: string; value: string }) => {
                      const { label, display, included } = formatEnt(e.key, e.value);
                      return (
                        <li key={e.key} className="flex items-start gap-3 text-sm">
                          <Check size={16} className={`mt-0.5 shrink-0 ${included ? (featured ? "text-signal" : "text-success") : (featured ? "text-white/25" : "text-ink-muted/40")}`} />
                          <span className={featured ? "text-white/85" : "text-ink"}>
                            <span className={featured ? "text-white/60" : "text-ink-muted"}>{label}:</span> {display}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-8">
                    <Link href="/register" className={`w-full ${featured ? "btn bg-white text-ink hover:bg-white/90" : "btn-primary"}`}>
                      {p.monthlyPrice === 0 ? "Start free" : "Get started"}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mx-auto mt-12 max-w-3xl rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-muted sm:p-8">
            <p><span className="font-medium text-ink">Billing note:</span> Whop checkout is used when configured. If billing is not configured in this environment, the billing page will show an honest configuration status.</p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
