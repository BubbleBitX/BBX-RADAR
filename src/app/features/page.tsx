import { Radar, BellRing, LineChart, ShieldCheck, Zap, Globe2, Filter, History, Plug } from "lucide-react";
import { MarketingPage } from "@/components/marketing-page";

export const metadata = { title: "Features" };

const features = [
  { icon: Radar, title: "Product monitoring", desc: "Track products across supported retailers with configurable check intervals and regional awareness. RADAR keeps a structured observation history so you can see what changed." },
  { icon: BellRing, title: "Smart alerts", desc: "Define rules for price drops, restocks, and availability changes. Alerts are deduped and tracked through delivery status for clarity." },
  { icon: LineChart, title: "Price intelligence", desc: "View price observations and trend context before acting. Understand whether a signal is a blip or a meaningful move." },
  { icon: Filter, title: "Watchlists & organization", desc: "Group products by intent — personal buys, restock targets, or market opportunities. Keep monitoring structured as it scales." },
  { icon: Plug, title: "Delivery integrations", desc: "Receive signals in-dashboard and through configured channels like Discord. Integration status is surfaced honestly when credentials are missing." },
  { icon: History, title: "Alert history", desc: "Review what fired, when, and why. Alert history helps you trust the system and refine your rules over time." },
  { icon: ShieldCheck, title: "Secure by design", desc: "Server-side entitlement enforcement, validated inputs, and protected integration credentials. No sensitive secrets exposed to the browser." },
  { icon: Zap, title: "Fast setup", desc: "Create an account, add watchlists, configure rules, and start monitoring quickly. The product is designed for clarity, not configuration overload." },
  { icon: Globe2, title: "Global-ready architecture", desc: "Multi-currency and region-aware data models support global retail monitoring as source coverage expands." },
];

export default function FeaturesPage() {
  return (
    <MarketingPage
      eyebrow="Features"
      title={<>Everything RADAR needs to <span className="italic text-signal">catch the signal.</span></>}
      description="Monitoring, alerts, history, and integrations — designed as a clear, reliable retail intelligence workflow."
    >
      <section className="section-pad">
        <div className="container-wide grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {features.map((f) => (
            <article key={f.title} className="rounded-2xl border border-line bg-surface p-6">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-surface-alt text-ink">
                <f.icon size={20} strokeWidth={1.8} />
              </div>
              <h2 className="mt-5 text-lg font-semibold text-ink">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.desc}</p>
            </article>
          ))}
        </div>
      </section>
    </MarketingPage>
  );
}
