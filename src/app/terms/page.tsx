import { MarketingPage } from "@/components/marketing-page";

export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <MarketingPage
      eyebrow="Legal"
      title={<>Terms of <span className="italic text-signal">service.</span></>}
      description="Terms governing use of BUBBLEBITX RADAR and its monitoring services."
    >
      <section className="section-pad">
        <div className="container-wide max-w-3xl">
          <div className="space-y-8 text-sm leading-relaxed text-ink-muted">
            <div className="rounded-2xl border border-danger/20 bg-danger-soft p-5 text-danger">
              <span className="font-medium">Draft notice:</span> This page is a product placeholder and should be reviewed by legal counsel before public commercial launch.
            </div>
            <section>
              <h2 className="text-base font-semibold text-ink">Acceptance</h2>
              <p className="mt-2">By using BUBBLEBITX RADAR, you agree to these terms. The service is provided on an &ldquo;as-is&rdquo; basis.</p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-ink">User conduct</h2>
              <p className="mt-2">You may not use RADAR for unauthorized monitoring, data harvesting, or actions that interfere with source services. Account sharing is prohibited.</p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-ink">Subscription and billing</h2>
              <p className="mt-2">Plans are enforced server-side. Billing is handled by configured providers. Entitlements determine access to features and limits.</p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-ink">Termination</h2>
              <p className="mt-2">Accounts may be suspended for repeated ToS violations or non-payment. See the privacy page for data retention on termination.</p>
            </section>
          </div>
        </div>
      </section>
    </MarketingPage>
  );
}
