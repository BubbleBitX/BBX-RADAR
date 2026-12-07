"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  ListChecks,
  Bell,
  History,
  Plug,
  CreditCard,
  Settings,
  Shield,
  Menu,
  X,
  LogOut,
  Package,
  Users,
  Activity,
  DollarSign,
  Compass,
  Crosshair,
  TrendingUp,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand";
import { WorkspaceSwitcher, type WorkspaceMode } from "./workspace-switcher";

type User = { name?: string | null; email?: string | null; role: string; workspaceMode?: string | null };

type NavItemDef = { href: string; label: string; icon: typeof LayoutDashboard };

const discover: NavItemDef = { href: "/dashboard/discover", label: "Discover", icon: Compass };
const tracking: NavItemDef = { href: "/dashboard/tracking", label: "My Tracking", icon: Crosshair };
const watchlistsNav: NavItemDef = { href: "/dashboard/watchlists", label: "Watchlists", icon: ListChecks };
const alertsNav: NavItemDef = { href: "/dashboard/alerts", label: "Alerts", icon: Bell };
const intelligence: NavItemDef = { href: "/dashboard/intelligence", label: "Price Intelligence", icon: TrendingUp };
const opportunities: NavItemDef = { href: "/dashboard/opportunities", label: "Opportunities", icon: Sparkles };
const historyNav: NavItemDef = { href: "/dashboard/history", label: "History", icon: History };
const integrationsNav: NavItemDef = { href: "/dashboard/integrations", label: "Integrations", icon: Plug };
const billingNav: NavItemDef = { href: "/dashboard/billing", label: "Billing", icon: CreditCard };
const settingsNav: NavItemDef = { href: "/dashboard/settings", label: "Settings", icon: Settings };

const overviewNav: NavItemDef = { href: "/dashboard", label: "Overview", icon: LayoutDashboard };

function buildMainNav(mode: WorkspaceMode): NavItemDef[] {
  if (mode === "reseller") {
    return [
      overviewNav,
      discover,
      opportunities,
      intelligence,
      tracking,
      { ...watchlistsNav, label: "Sourcing lists" },
      alertsNav,
      historyNav,
      integrationsNav,
      billingNav,
      settingsNav,
    ];
  }
  return [
    overviewNav,
    discover,
    tracking,
    watchlistsNav,
    alertsNav,
    opportunities,
    intelligence,
    historyNav,
    integrationsNav,
    billingNav,
    settingsNav,
  ];
}

const adminNav = [
  { href: "/admin", label: "Overview", icon: Shield },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/jobs", label: "Jobs", icon: Activity },
  { href: "/admin/revenue", label: "Revenue", icon: DollarSign },
  { href: "/admin/integrations", label: "Integrations", icon: Plug },
  { href: "/admin/settings", label: "System", icon: Settings },
];

function NavItem({ href, label, icon: Icon, onNavigate }: { href: string; label: string; icon: typeof LayoutDashboard; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = href === "/dashboard" || href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(href + "/");
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
        active ? "bg-ink text-white" : "text-ink-muted hover:bg-surface-alt hover:text-ink",
      )}
    >
      <Icon size={17} strokeWidth={1.8} className={cn(active ? "text-signal" : "text-ink-muted group-hover:text-ink")} />
      <span>{label}</span>
    </Link>
  );
}

export function DashboardShell({
  user,
  role,
  children,
  title,
  subtitle,
  actions,
}: {
  user?: User | null;
  role?: string;
  children: ReactNode;
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const resolvedRole = user?.role ?? role ?? "customer";
  const mode: WorkspaceMode = user?.workspaceMode === "reseller" ? "reseller" : "shopping";
  const resolvedName = user?.name || user?.email || "User";
  const resolvedEmail = user?.email || "";
  const resolvedInitial = (user?.name || user?.email || "U").slice(0, 1).toUpperCase();
  const mainNav = buildMainNav(mode);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-5 py-5">
        <BrandMark href="/dashboard" />
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-2">
        <div className="px-3 mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">Workspace</span>
        </div>
        <div className="px-1 pb-3">
          <WorkspaceSwitcher mode={mode} />
        </div>
        <nav className="space-y-1" aria-label="Dashboard navigation">
          {mainNav.map((item) => (
            <NavItem key={item.href} {...item} onNavigate={() => setMobileOpen(false)} />
          ))}
        </nav>

      {resolvedRole === "admin" && (
        <div className="mt-2 border-t border-line pt-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted px-3 mb-2">Admin</div>
          <nav className="space-y-1" aria-label="Admin navigation">
            {adminNav.map((item) => (
              <NavItem key={item.href} {...item} onNavigate={() => setMobileOpen(false)} />
            ))}
          </nav>
        </div>
      )}
      </div>

      <div className="shrink-0 border-t border-line p-4">
        <div className="flex items-center gap-3 rounded-xl bg-surface-alt/60 px-3 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
            {resolvedInitial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-ink">{resolvedName}</div>
            <div className="truncate text-xs text-ink-muted">{resolvedEmail}</div>
          </div>
        </div>
        <form action="/api/auth/logout" method="POST" className="mt-2">
          <button type="submit" className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-muted transition hover:bg-surface-alt hover:text-ink">
            <LogOut size={16} /> Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="lg:grid lg:min-h-screen lg:grid-cols-[260px_1fr]">
        <aside className="hidden border-r border-line bg-surface lg:sticky lg:top-0 lg:block lg:h-screen">
          {sidebar}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-ink/20 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-[280px] border-r border-line bg-surface shadow-lift">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-alt"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
              {sidebar}
            </aside>
          </div>
        )}

        <div className="min-w-0">
          <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/90 backdrop-blur-md">
            <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface lg:hidden"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open menu"
                >
                  <Menu size={18} />
                </button>
                <div>
                  {title && <h1 className="text-lg font-semibold tracking-tight text-ink sm:text-xl">{title}</h1>}
                  {subtitle && <p className="hidden text-sm text-ink-muted sm:block">{subtitle}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2">{actions}</div>
            </div>
          </header>
          <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
