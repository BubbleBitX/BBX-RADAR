import Link from "next/link";
import { BrandMark } from "./brand";

const cols = [
  {
    title: "Product",
    links: [
      { href: "/#product", label: "Overview" },
      { href: "/features", label: "Features" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/supported-sources", label: "Supported sources" },
      { href: "/pricing", label: "Pricing" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/docs", label: "Documentation" },
      { href: "/contact", label: "Contact" },
      { href: "/faq", label: "FAQ" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
  {
    title: "Access",
    links: [
      { href: "/login", label: "Sign in" },
      { href: "/register", label: "Create account" },
      { href: "/dashboard", label: "Dashboard" },
    ],
  },
];

export function PublicFooter() {
  return (
    <footer className="border-t border-line bg-surface-alt/40">
      <div className="container-wide py-14 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <BrandMark />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-ink-muted">
              BUBBLEBITX RADAR tracks retail availability, price changes, and deal signals so you can act with confidence.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-xs text-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
              Monitoring intelligence, built for clarity.
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {cols.map((col) => (
              <div key={col.title}>
                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">{col.title}</div>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((l) => (
                    <li key={l.href + l.label}>
                      <Link href={l.href} className="text-sm text-ink/80 transition hover:text-signal">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <div>© {new Date().getFullYear()} BUBBLEBITX. BUBBLEBITX RADAR.</div>
          <div className="flex items-center gap-4">
            <span>Designed for retail signal clarity.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
