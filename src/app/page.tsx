import Link from "next/link";
import {
  ArrowRight,
  Radar,
  BellRing,
  LineChart,
  ShieldCheck,
  Zap,
  Globe2,
  Check,
  ChevronRight,
} from "lucide-react";
import { getDb } from "@/db/client";
import { plans, planEntitlements } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { PublicShell } from "@/components/public-shell";

export const metadata = {
  title: "BUBBLEBITX RADAR — Track products. Catch signals. Act faster.",
  description:
    "BUBBLEBITX RADAR monitors product availability, price changes, and retail signals so you never miss the moment that matters.",
};

async function getPricingPreview() {
  try {
    const db = getDb();
    const allPlans = await db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sortOrder));
    const ents = await db.select().from(planEntitlements);
    const entByPlan = new Map<string, { key: string; value: string }[]>();
    for (const e of ents) {
      const arr = entByPlan.get(e.planId) || [];
      arr.push({ key: e.key, value: e.value });
      entByPlan.set(e.planId, arr);
    }
    return { allPlans, entByPlan };
  } catch {
    return { allPlans: [], entByPlan: new Map() };
  }
}

function formatEnt(key: string, raw: string) {
  let value: unknown = raw;
  try { value = JSON.parse(raw); } catch { /* keep raw */ }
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
  if (typeof value === "boolean") return { label, display: value ? "Included" : "—" };
  if (key === "monitoring_interval_minutes") return { label, display: `Every ${value} min` };
  if (key === "alert_history_days") return { label, display: `${value} days` };
  return { label, display: String(value) };
}

function HeroPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-b from-signal/10 via-transparent to-transparent" aria-hidden="true" />
      <div className="relative overflow-hidden rounded-2xl border border-line bg-white shadow-lift">
        <div className="flex items-center justify-between border-b border-line bg-surface-alt/40 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-signal/60" />
            <span className="h-2.5 w-2.5 rounded-full bg-warn/60" />
            <span className="h-2.5 w-2.5 rounded-full bg-success/60" />
          </div>
          <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink-muted">RADAR Overview</div>
          <div className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-medium text-success">Live</div>
        </div>
        <div className="grid gap-3 p-4 sm:p-5">
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Tracked", value: "24", note: "products" },
              { label: "Alerts", value: "7", note: "this week" },
              { label: "Signals", value: "3", note: "new today" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-line bg-canvas/70 p-3">
                <div className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">{s.label}</div>
                <div className="mt-1 font-display text-2xl text-ink">{s.value}</div>
                <div className="text-[11px] text-ink-muted">{s.note}</div>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-line p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium text-ink">Recent signals</div>
              <div className="text-[11px] text-ink-muted">Updated 2m ago</div>
            </div>
            <div className="mt-3 space-y-2.5">
              {[
                { type: "Price drop", name: "Sony WH-1000XM5", detail: "−12% · $278.00", tone: "text-success bg-success-soft border-success/20" },
                { type: "Restock", name: "Nintendo Switch OLED", detail: "Back in stock · Best Buy", tone: "text-info bg-info-soft border-info/20" },
                { type: "Availability", name: "AirPods Pro 2", detail: "Low stock · 3 retailers", tone: "text-warn bg-warn-soft border-warn/20" },
              ].map((a) => (
                <div key={a.name} className="flex items-center justify-between gap-3 rounded-lg border border-line/70 bg-canvas/40 px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${a.tone}`}>{a.type}</span>
                      <span className="truncate text-sm text-ink">{a.name}</span>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-ink-muted">{a.detail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const { allPlans, entByPlan } = await getPricingPreview();

  return (
    <PublicShell>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute right-[-10%] top-[-20%] h-[520px] w-[520px] rounded-full border border-signal/10" />
          <div className="absolute right-[-5%] top-[-12%] h-[400px] w-[400px] rounded-full border border-signal/10" />
          <div className="absolute right-[0%] top-[-4%] h-[280px] w-[280px] rounded-full border border-signal/[0.12]" />
        </div>
        <div className="container-wide relative grid gap-12 py-16 sm:py-20 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-16 lg:py-24">
          <div>
            <p className="eyebrow">Retail intelligence platform</p>
            <h1 className="mt-5 font-display text-[clamp(2.75rem,7vw,5.5rem)] leading-[0.92] tracking-[-0.035em] text-ink">
              Know when <span className="italic text-signal">the market</span> moves.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
              BUBBLEBITX RADAR monitors product availability, price changes, and retail signals across your watchlists — so you act on opportunity, not guesswork.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/register" className="btn-primary px-6 py-3">
                Start tracking free <ArrowRight size={16} />
              </Link>
              <Link href="/#how-it-works" className="btn-secondary px-6 py-3">
                See how it works
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
              {["No credit card required", "Real-time signal alerts", "Built for serious buyers"].map((t) => (
                <span key={t} className="inline-flex items-center gap-2">
                  <Check size={14} className="text-success" /> {t}
                </span>
              ))}
            </div>
          </div>
          <HeroPreview />
        </div>
      </section>

      {/* Signal strip */}
      <section className="border-b border-line bg-surface">
        <div className="container-wide grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          {[
            { value: "Price drops", label: "Catch changes before they vanish" },
            { value: "Restocks", label: "Know the moment items return" },
            { value: "Multi-retailer", label: "Monitor across supported sources" },
            { value: "Alert delivery", label: "Dashboard and Discord notifications" },
          ].map((item) => (
            <div key={item.value} className="bg-surface px-5 py-6 sm:px-6">
              <div className="text-sm font-semibold text-ink">{item.value}</div>
              <div className="mt-1 text-sm text-ink-muted">{item.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Product value */}
      <section id="product" className="section-pad">
        <div className="container-wide">
          <div className="max-w-2xl">
            <p className="eyebrow">What RADAR does</p>
            <h2 className="display-2 mt-4 font-normal">
              Retail monitoring, <span className="italic">without the noise.</span>
            </h2>
            <p className="body-lead mt-5">
              RADAR turns scattered product checks into a clear signal stream. Track what matters, set rules that match your intent, and get alerted when the market moves.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[
              { icon: Radar, title: "Product monitoring", desc: "Track products across supported retailers with configurable intervals, regional awareness, and structured observation history.", accent: "text-signal bg-signal-soft" },
              { icon: BellRing, title: "Smart alerts", desc: "Get notified on price drops, restocks, and availability changes. Dedupe and delivery tracking keep signals actionable.", accent: "text-info bg-info-soft" },
              { icon: LineChart, title: "Price intelligence", desc: "See price history and trend context before you act. Understand the move, not just the moment.", accent: "text-success bg-success-soft" },
              { icon: ShieldCheck, title: "Secure by design", desc: "Server-side entitlements, audit visibility, and validated integrations. Credentials stay protected.", accent: "text-ink bg-surface-alt" },
              { icon: Zap, title: "Fast setup", desc: "Add watchlists, set alert rules, connect delivery channels, and start monitoring without a complex setup ritual.", accent: "text-warn bg-warn-soft" },
              { icon: Globe2, title: "Global-ready", desc: "Multi-currency and region-aware architecture designed for retail monitoring across markets and time zones.", accent: "text-info bg-info-soft" },
            ].map((f) => (
              <article key={f.title} className="group rounded-2xl border border-line bg-surface p-6 transition duration-200 hover:-translate-y-0.5 hover:shadow-soft">
                <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${f.accent}`}>
                  <f.icon size={20} strokeWidth={1.8} />
                </div>
                <h3 className="mt-5 text-lg font-semibold text-ink">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="section-pad border-y border-line bg-surface-alt/35">
        <div className="container-wide">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <div>
              <p className="eyebrow">How it works</p>
              <h2 className="display-2 mt-4 font-normal">
                From watchlist to <span className="italic">signal.</span>
              </h2>
              <p className="body-lead mt-5 max-w-lg">
                RADAR is built around a simple loop: track products, evaluate changes, deliver alerts. You stay in control of what counts as a signal.
              </p>
              <Link href="/register" className="btn-primary mt-8">
                Create your account <ArrowRight size={16} />
              </Link>
            </div>
            <div className="space-y-4">
              {[
                { num: "01", title: "Add products to watchlists", desc: "Organize the products you care about by intent — personal buys, restock targets, or market opportunities." },
                { num: "02", title: "Set alert rules", desc: "Define what matters: price drops, restocks, availability changes, or threshold-based triggers." },
                { num: "03", title: "Receive actionable signals", desc: "When conditions match, RADAR delivers clear alerts to your dashboard and connected channels." },
              ].map((step) => (
                <div key={step.num} className="flex gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
                  <div className="font-mono text-sm text-signal">{step.num}</div>
                  <div>
                    <h3 className="text-base font-semibold text-ink">{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Use cases */}
      <section className="section-pad">
        <div className="container-wide">
          <div className="max-w-2xl">
            <p className="eyebrow">Who it&apos;s for</p>
            <h2 className="display-2 mt-4 font-normal">Built for people who <span className="italic">watch the market.</span></h2>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              { title: "Collectors", desc: "Track hard-to-find releases and restocks without refreshing pages all day. Get notified when availability changes.", items: ["Restock alerts", "Release tracking", "Watchlist organization"] },
              { title: "Deal hunters", desc: "Monitor price movements across products you want and act when the price hits your target.", items: ["Price drop signals", "Target thresholds", "Alert history"] },
              { title: "Operators & resellers", desc: "Keep visibility on market movement, availability, and pricing signals across multiple products and regions.", items: ["Multi-product tracking", "Regional awareness", "Operational clarity"] },
            ].map((c) => (
              <div key={c.title} className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-display text-2xl text-ink">{c.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">{c.desc}</p>
                <ul className="mt-5 space-y-2">
                  {c.items.map((it) => (
                    <li key={it} className="flex items-center gap-2 text-sm text-ink">
                      <span className="h-1 w-1 rounded-full bg-signal" aria-hidden="true" /> {it}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing preview */}
      <section className="section-pad border-y border-line bg-surface-alt/35">
        <div className="container-wide">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow">Pricing</p>
              <h2 className="display-2 mt-4 font-normal">Simple plans. <span className="italic">Clear limits.</span></h2>
              <p className="body-lead mt-4">Start free, upgrade when your monitoring needs grow. Entitlements are enforced server-side.</p>
            </div>
            <Link href="/pricing" className="btn-secondary shrink-0">View full pricing <ChevronRight size={16} /></Link>
          </div>
          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {allPlans.length === 0 ? (
              <div className="panel p-8 text-sm text-ink-muted lg:col-span-3">Pricing plans load from the database. Seed the database to display plan cards.</div>
            ) : allPlans.map((p) => {
              const ents = entByPlan.get(p.id) || [];
              const featured = p.code === "pro";
              return (
                <div key={p.id} className={`relative rounded-2xl border p-6 sm:p-7 ${featured ? "border-ink bg-ink text-white shadow-lift" : "border-line bg-surface"}`}>
                  {featured && <div className="absolute right-5 top-5 rounded-full bg-signal px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">Most popular</div>}
                  <div className={`text-xs font-semibold uppercase tracking-[0.16em] ${featured ? "text-white/60" : "text-ink-muted"}`}>{p.code}</div>
                  <h3 className={`mt-2 font-display text-3xl ${featured ? "text-white" : "text-ink"}`}>{p.name}</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className={`font-display text-4xl ${featured ? "text-white" : "text-ink"}`}>${p.monthlyPrice.toFixed(0)}</span>
                    <span className={featured ? "text-white/60" : "text-ink-muted"}>/mo</span>
                  </div>
                  <p className={`mt-3 text-sm ${featured ? "text-white/70" : "text-ink-muted"}`}>{p.description}</p>
                  <ul className="mt-6 space-y-2.5">
                    {ents.slice(0, 6).map((e: { key: string; value: string }) => {
                      const { label, display } = formatEnt(e.key, e.value);
                      return (
                        <li key={e.key} className={`flex items-start justify-between gap-4 text-sm ${featured ? "text-white/85" : "text-ink"}`}>
                          <span className={featured ? "text-white/70" : "text-ink-muted"}>{label}</span>
                          <span className="font-medium">{display}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <Link href="/register" className={`mt-7 w-full ${featured ? "btn bg-white text-ink hover:bg-white/90" : "btn-primary"}`}>
                    {p.monthlyPrice === 0 ? "Start free" : "Get started"}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="section-pad">
        <div className="container-wide grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">FAQ</p>
            <h2 className="display-2 mt-4 font-normal">Questions, <span className="italic">answered.</span></h2>
            <p className="body-lead mt-4 max-w-md">The essentials before you start tracking. For setup details, see the documentation.</p>
          </div>
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {[
              { q: "What does RADAR monitor?", a: "RADAR tracks product data from supported retail sources, including availability and price changes. Monitoring coverage depends on configured adapters and source availability." },
              { q: "How are alerts delivered?", a: "Alerts appear in your RADAR dashboard. Discord delivery is available on plans that include it, once Discord credentials and account linking are configured." },
              { q: "Is this real-time?", a: "Monitoring runs on configurable intervals based on your plan and system configuration. RADAR is designed for timely signals, but delivery timing depends on source checks, queue processing, and integration status." },
              { q: "Do you store payment credentials?", a: "No. Payment processing is handled by the configured billing provider. RADAR stores subscription and entitlement state needed to enforce plan limits." },
            ].map((item) => (
              <details key={item.q} className="group px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-ink">
                  {item.q}
                  <span className="text-ink-muted transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 pr-8 text-sm leading-relaxed text-ink-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="pb-16 sm:pb-20 lg:pb-24">
        <div className="container-wide">
          <div className="relative overflow-hidden rounded-[2rem] bg-ink px-6 py-12 text-white sm:px-10 sm:py-14 lg:px-14">
            <div className="absolute right-0 top-0 h-64 w-64 rounded-full border border-white/10 translate-x-1/3 -translate-y-1/3" aria-hidden="true" />
            <div className="absolute right-12 top-8 h-40 w-40 rounded-full border border-signal/30" aria-hidden="true" />
            <div className="relative max-w-2xl">
              <p className="eyebrow before:bg-signal text-white/60">Start tracking</p>
              <h2 className="mt-4 font-display text-3xl leading-tight sm:text-5xl">
                Stop checking. <span className="italic text-signal">Start knowing.</span>
              </h2>
              <p className="mt-4 max-w-xl text-white/70">
                Create your free RADAR account, add your first watchlist, and let signals come to you.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/register" className="btn bg-white text-ink hover:bg-white/90 px-6">Create free account</Link>
                <Link href="/pricing" className="btn border border-white/20 text-white hover:bg-white/10 px-6">See pricing</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
