import { MarketingPage } from "@/components/marketing-page";
import { Mail, MessageSquare, FileText } from "lucide-react";

export const metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <MarketingPage
      eyebrow="Contact"
      title={<>Get in <span className="italic text-signal">touch.</span></>}
      description="Questions about RADAR, account access, or integrations? Reach out through the appropriate channel."
    >
      <section className="section-pad">
        <div className="container-wide grid gap-4 md:grid-cols-3">
          {[
            { icon: Mail, title: "General inquiries", desc: "For product questions, partnerships, or general support.", action: "support@bubblebitx.com", href: "mailto:support@bubblebitx.com" },
            { icon: MessageSquare, title: "Product feedback", desc: "Report issues, request features, or share monitoring feedback.", action: "Open documentation", href: "/docs" },
            { icon: FileText, title: "Documentation", desc: "Setup, architecture, environment, and launch readiness guides.", action: "Browse docs", href: "/docs" },
          ].map((c) => (
            <div key={c.title} className="rounded-2xl border border-line bg-surface p-6">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-surface-alt text-ink"><c.icon size={20} strokeWidth={1.8} /></div>
              <h2 className="mt-5 text-lg font-semibold text-ink">{c.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{c.desc}</p>
              <a href={c.href} className="mt-5 inline-flex text-sm font-medium text-signal hover:text-signal-dark">{c.action}</a>
            </div>
          ))}
        </div>
      </section>
    </MarketingPage>
  );
}
