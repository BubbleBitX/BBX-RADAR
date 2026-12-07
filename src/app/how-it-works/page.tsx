import Link from "next/link";
import { MarketingPage } from "@/components/marketing-page";

export const metadata = { title: "How it works" };

export default function HowItWorksPage() {
  return (
    <MarketingPage
      eyebrow="How it works"
      title={<>From <span className="italic text-signal">watchlist</span> to <span className="italic text-signal">signal.</span></>}
      description="RADAR is built around a simple, transparent loop so you always know what's happening and why."
    >
      <section className="section-pad">
        <div className="container-wide">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-ink-muted mb-4">Simple loop</p>
              <h2 className="display-2 mt-4 font-normal">
                Three steps to <span className="italic">clearer monitoring.</span>
              </h2>
              <p className="body-lead mt-5">
                Add the products you care about, set the rules that match your intent, and let RADAR deliver clean, actionable signals when the market moves.
              </p>
              <Link href="/register" className="btn-primary mt-8">Create your account</Link>
            </div>
            <div className="space-y-4">
              {[
                { num: "01", title: "Add products to watchlists", desc: "Organize the products you care about by intent — personal buys, restock targets, or market opportunities. Watchlists keep monitoring structured as you scale." },
                { num: "02", title: "Set alert rules", desc: "Define what matters: price drops, restocks, availability changes, or threshold-based triggers. Rules are stored server-side and evaluated on a schedule." },
                { num: "03", title: "Receive actionable signals", desc: "When conditions match, RADAR delivers alerts to your dashboard. Connected delivery channels like Discord surface signals where you already are." },
              ].map((step) => (
                <div key={step.num} className="flex gap-4 rounded-xl border border-line bg-surface p-5 sm:p-6">
                  <div className="font-mono text-sm text-signal">{step.num}</div>
                  <div>
                    <h3 className="font-medium text-ink">{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </MarketingPage>
  );
}
