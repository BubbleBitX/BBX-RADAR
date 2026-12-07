import { MarketingPage } from "@/components/marketing-page";

export const metadata = { title: "Supported sources" };

const sources = [
  { name: "Amazon", status: "Adapter available", note: "Product availability and price monitoring through configured adapter." },
  { name: "Walmart", status: "Adapter available", note: "Retail listing monitoring where source access is configured." },
  { name: "Best Buy", status: "Adapter available", note: "Availability and price signal tracking for supported listings." },
  { name: "Target", status: "Adapter available", note: "Retail product monitoring through configured source adapter." },
  { name: "Additional sources", status: "Expanding", note: "New adapters are added as they are validated and configured safely." },
];

export default function SupportedSourcesPage() {
  return (
    <MarketingPage
      eyebrow="Supported sources"
      title={<>Where RADAR <span className="italic text-signal">watches.</span></>}
      description="RADAR monitors supported retail sources through configured adapters. Coverage depends on adapter availability, credentials, and source access."
    >
      <section className="section-pad">
        <div className="container-wide">
          <div className="grid gap-4 md:grid-cols-2">
            {sources.map((s) => (
              <div key={s.name} className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-lg font-semibold text-ink">{s.name}</h2>
                  <span className={`badge ${s.status === "Expanding" ? "badge-warn" : "badge-neutral"}`}>{s.status}</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">{s.note}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 rounded-2xl border border-line bg-surface-alt/50 p-6 text-sm text-ink-muted">
            <span className="font-medium text-ink">Honest status:</span> Adapter availability in code does not guarantee live monitoring. Each source requires valid configuration, credentials where applicable, and healthy runtime execution.
          </div>
        </div>
      </section>
    </MarketingPage>
  );
}
