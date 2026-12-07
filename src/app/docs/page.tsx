import Link from "next/link";
import { ArrowUpRight, Book, Code2, Shield, Rocket, Map, Server } from "lucide-react";
import { PublicShell } from "@/components/public-shell";

export const metadata = { title: "Documentation" };

const REPO_URL = "https://github.com/BubbleBitX/BBX-RADAR";
const BRANCH = "main";

const docs = [
  { icon: Book, label: "README", desc: "Project overview, setup, scripts, and repository structure.", file: "README.md" },
  { icon: Map, label: "Architecture", desc: "System boundaries, data flow, and component responsibilities.", file: "docs/ARCHITECTURE.md" },
  { icon: Code2, label: "API Reference", desc: "Route contracts, request shapes, and response behavior.", file: "docs/API.md" },
  { icon: Server, label: "Environment", desc: "Required and optional environment variables and configuration.", file: "docs/ENV.md" },
  { icon: Shield, label: "Security", desc: "Security model, controls, and hardening guidance.", file: "docs/SECURITY.md" },
  { icon: Rocket, label: "Launch Checklist", desc: "What must be verified before a commercial production launch.", file: "docs/LAUNCH_CHECKLIST.md" },
];

export default function DocsPage() {
  return (
    <PublicShell>
      <section className="section-pad border-b border-line">
        <div className="container-wide">
          <div className="max-w-3xl">
            <p className="eyebrow">Documentation</p>
            <h1 className="display-1 mt-4 font-normal">Built to be <span className="italic text-signal">understood.</span></h1>
            <p className="body-lead mt-5">Setup guides, architecture notes, API contracts, and launch checklists. RADAR is documented as a real product, not a demo.</p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {docs.map((d) => (
              <a
                key={d.file}
                href={`${REPO_URL}/blob/${BRANCH}/${d.file}`}
                target="_blank"
                rel="noreferrer"
                className="group rounded-2xl border border-line bg-surface p-6 transition hover:-translate-y-0.5 hover:shadow-soft"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-surface-alt text-ink">
                  <d.icon size={18} strokeWidth={1.8} />
                </div>
                <h2 className="mt-4 text-base font-semibold text-ink">{d.label}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{d.desc}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="font-mono text-xs text-ink-muted">{d.file}</span>
                  <ArrowUpRight size={14} className="text-ink-muted group-hover:text-signal" />
                </div>
              </a>
            ))}
          </div>

          <div className="mt-10 rounded-2xl border border-line bg-surface-alt/50 p-6 sm:p-8">
            <h2 className="text-base font-semibold text-ink">Need to get running?</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted max-w-2xl">
              Start with <code className="font-mono text-xs bg-surface px-1.5 py-0.5 rounded border border-line">README.md</code> for setup, then review <code className="font-mono text-xs bg-surface px-1.5 py-0.5 rounded border border-line">docs/ENV.md</code> for configuration. For production, follow <code className="font-mono text-xs bg-surface px-1.5 py-0.5 rounded border border-line">docs/LAUNCH_CHECKLIST.md</code>.
            </p>
            <div className="mt-4 flex gap-3">
              <Link href="/register" className="btn-primary">Create account</Link>
              <Link href="/pricing" className="btn-secondary">View pricing</Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
