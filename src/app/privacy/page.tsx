import { MarketingPage } from "@/components/marketing-page";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <MarketingPage
      eyebrow="Legal"
      title={<>Privacy <span className="italic text-signal">policy.</span></>}
      description="How BUBBLEBITX RADAR handles account data, monitoring data, and operational information."
    >
      <section className="section-pad">
        <div className="container-wide max-w-3xl">
          <div className="space-y-8 text-sm leading-relaxed text-ink-muted">
            <div className="rounded-2xl border border-warn/20 bg-warn-soft p-5 text-warn">
              <span className="font-medium">Draft notice:</span> This page is a product placeholder and should be reviewed by legal counsel before public commercial launch.
            </div>
            <section>
              <h2 className="text-base font-semibold text-ink">Data we collect</h2>
              <p className="mt-2">Account information (name, email, password hash), watchlist and alert configuration, product monitoring preferences, and operational logs needed to run the service.</p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-ink">How we use data</h2>
              <p className="mt-2">To provide monitoring, deliver alerts, enforce plan entitlements, secure accounts, and improve system reliability. We do not sell personal account data.</p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-ink">Integrations and third parties</h2>
              <p className="mt-2">When you connect integrations like Discord or use billing providers like Whop, relevant data is processed according to those providers&apos; configurations and policies. RADAR stores only what is needed for functionality and auditability.</p>
            </section>
            <section>
              <h2 className="text-base font-semibold text-ink">Security</h2>
              <p className="mt-2">Passwords are hashed, sessions are server-managed, and sensitive integration credentials should be stored server-side. See the Security documentation for the current control model.</p>
            </section>
          </div>
        </div>
      </section>
    </MarketingPage>
  );
}
