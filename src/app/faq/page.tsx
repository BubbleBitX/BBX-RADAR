import { MarketingPage } from "@/components/marketing-page";

export const metadata = { title: "FAQ" };

const faqs = [
  { q: "What does RADAR monitor?", a: "RADAR tracks product data from supported retail sources, including availability and price changes. Monitoring coverage depends on configured adapters and source availability." },
  { q: "How are alerts delivered?", a: "Alerts appear in your RADAR dashboard. Discord delivery is available on plans that include it, once Discord credentials and account linking are configured." },
  { q: "Is monitoring real-time?", a: "Monitoring runs on configurable intervals based on your plan and system configuration. RADAR is designed for timely signals, but delivery timing depends on source checks, queue processing, and integration status." },
  { q: "Do you store payment credentials?", a: "No. Payment processing is handled by the configured billing provider. RADAR stores subscription and entitlement state needed to enforce plan limits." },
  { q: "Can I use RADAR before integrations are configured?", a: "Yes. You can create an account, explore the dashboard, and manage watchlists. Live monitoring and external delivery depend on configured adapters, workers, and integration credentials." },
  { q: "What happens when a plan limit is reached?", a: "Entitlements are enforced server-side. The UI should explain the limit clearly, and upgrade paths are available through the billing page when billing is configured." },
];

export default function FaqPage() {
  return (
    <MarketingPage
      eyebrow="FAQ"
      title={<>Questions, <span className="italic text-signal">answered.</span></>}
      description="The essentials before you start tracking. Honest answers, no marketing fog."
    >
      <section className="section-pad">
        <div className="container-wide max-w-4xl">
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {faqs.map((item) => (
              <details key={item.q} className="group px-6 py-5 sm:px-8">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-ink sm:text-base">
                  {item.q}
                  <span className="shrink-0 text-ink-muted transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 max-w-2xl pr-8 text-sm leading-relaxed text-ink-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </MarketingPage>
  );
}
