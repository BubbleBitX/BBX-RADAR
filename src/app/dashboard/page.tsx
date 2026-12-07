import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageUser } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { alerts, plans, subscriptions, watchlistItems, watchlists } from "@/db/schema";
import { and, count, countDistinct, desc, eq } from "drizzle-orm";
import { ArrowRight, Bell, CreditCard, ListChecks, Plus, Radar, Search, Sparkles } from "lucide-react";

export const metadata = { title: "Overview" };

const TYPE_LABELS: Record<string, string> = {
  PRICE_DROP: "Price drop",
  PRICE_BELOW_TARGET: "Target price",
  RESTOCK: "Back in stock",
  BACK_IN_STOCK: "Back in stock",
  AVAILABILITY_CHANGE: "Availability",
};

export default async function DashboardPage() {
  const user = await requirePageUser();
  const db = getDb();
  const reseller = user.workspaceMode === "reseller";

  const [watchlistCount] = await db
    .select({ value: count() })
    .from(watchlists)
    .where(eq(watchlists.userId, user.id));
  const [trackedCount] = await db
    .select({ value: countDistinct(watchlistItems.productId) })
    .from(watchlistItems)
    .where(eq(watchlistItems.userId, user.id));
  const [unreadCount] = await db
    .select({ value: count() })
    .from(alerts)
    .where(and(eq(alerts.userId, user.id), eq(alerts.isRead, false)));
  const recentAlerts = await db
    .select({
      id: alerts.id,
      type: alerts.type,
      title: alerts.title,
      message: alerts.message,
      createdAt: alerts.createdAt,
    })
    .from(alerts)
    .where(eq(alerts.userId, user.id))
    .orderBy(desc(alerts.createdAt))
    .limit(5);

  const [sub] = await db
    .select({ sub: subscriptions, plan: plans })
    .from(subscriptions)
    .innerJoin(plans, eq(subscriptions.planId, plans.id))
    .where(eq(subscriptions.userId, user.id))
    .limit(1);
  const planName = sub?.plan.name ?? "Free";
  const planStatus = sub?.sub.status ?? "active";

  const stats = [
    { label: "Tracked products", value: trackedCount?.value ?? 0, icon: Radar, note: "Across all watchlists" },
    { label: "Watchlists", value: watchlistCount?.value ?? 0, icon: ListChecks, note: "Your collections" },
    { label: "Unread alerts", value: unreadCount?.value ?? 0, icon: Bell, note: "Waiting for review" },
    { label: "Current plan", value: planName, icon: CreditCard, note: planStatus, isText: true },
  ];

  const quickActions = reseller
    ? [
        { href: "/dashboard/discover", label: "Find sourcing candidates", icon: Search },
        { href: "/dashboard/opportunities", label: "Review opportunities", icon: Sparkles },
        { href: "/dashboard/intelligence", label: "Read price movement", icon: Radar },
        { href: "/dashboard/tracking", label: "Manage tracking", icon: ListChecks },
      ]
    : [
        { href: "/dashboard/tracking", label: "Manage my tracking", icon: ListChecks },
        { href: "/dashboard/discover", label: "Discover products", icon: Search },
        { href: "/dashboard/alerts", label: "Review alerts", icon: Bell },
        { href: "/dashboard/billing", label: "Plan & billing", icon: CreditCard },
      ];

  return (
    <DashboardShell
      user={user}
      title="Overview"
      actions={
        <Link href="/dashboard/watchlists" className="btn btn-primary hidden sm:inline-flex">
          <Plus size={16} /> New watchlist
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="panel p-6 sm:p-7">
          <p className="eyebrow">{reseller ? "Reseller workspace" : "Shopping workspace"}</p>
          <h2 className="mt-3 font-display text-3xl tracking-tight text-ink sm:text-4xl">
            Welcome back, <span className="italic text-signal">{user.name.split(" ")[0]}</span>.
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
            {reseller
              ? "Your workspace is set up for sourcing: track movement, compare resale assumptions, and shortlist candidates. Alerts still run on the same monitoring engine."
              : "Here is what RADAR has recorded across your watchlists. Every price and availability signal comes from a recorded observation — nothing is estimated."}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="panel p-5">
              <div className="flex items-center justify-between">
                <div className="text-sm text-ink-muted">{s.label}</div>
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-surface-alt text-ink-muted">
                  <s.icon size={17} strokeWidth={1.8} />
                </div>
              </div>
              <div className={`mt-3 ${s.isText ? "text-2xl font-semibold tracking-tight" : "font-display text-4xl"} text-ink`}>
                {s.value}
              </div>
              <div className="mt-1 text-xs text-ink-muted">{s.note}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
          <div className="panel">
            <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h3 className="text-base font-semibold text-ink">Recent alerts</h3>
                <p className="text-sm text-ink-muted">Latest signals from your monitoring rules.</p>
              </div>
              <Link href="/dashboard/alerts" className="inline-flex items-center gap-1 text-sm font-medium text-signal hover:underline">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            {recentAlerts.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface-alt text-ink-muted">
                  <Bell size={20} />
                </div>
                <p className="mt-4 text-sm font-medium text-ink">No alerts yet</p>
                <p className="mt-1 text-sm text-ink-muted">Add a product and an alert rule, then run monitoring.</p>
              </div>
            ) : (
              <div className="divide-y divide-line/70">
                {recentAlerts.map((a) => (
                  <div key={a.id} className="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`badge ${a.type === "PRICE_DROP" ? "badge-success" : a.type === "RESTOCK" || a.type === "BACK_IN_STOCK" ? "badge-signal" : "badge-warn"}`}>
                          {TYPE_LABELS[a.type] ?? a.type.replaceAll("_", " ").toLowerCase()}
                        </span>
                        <span className="truncate text-sm font-medium text-ink">{a.title}</span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-sm text-ink-muted">{a.message}</p>
                    </div>
                    <div className="shrink-0 text-xs text-ink-muted">{new Date(a.createdAt).toLocaleDateString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="panel p-5 sm:p-6">
              <h3 className="text-base font-semibold text-ink">Quick actions</h3>
              <div className="mt-4 space-y-2">
                {quickActions.map((a) => (
                  <Link
                    key={a.href}
                    href={a.href}
                    className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm text-ink transition hover:bg-surface-alt/60"
                  >
                    <span className="inline-flex items-center gap-2">
                      <a.icon size={16} className="text-ink-muted" /> {a.label}
                    </span>
                    <ArrowRight size={14} className="text-ink-muted" />
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-info/15 bg-info-soft/40 p-5 sm:p-6">
              <div className="flex items-center gap-2 text-sm font-medium text-ink">
                <Radar size={16} className="text-info" /> Monitoring status
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Runs are recorded with counts and failure classes. A failed provider check never becomes an out-of-stock
                or price-change event.
              </p>
              <Link href="/dashboard/integrations" className="mt-3 inline-flex text-sm font-medium text-info hover:underline">
                View data sources
              </Link>
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
