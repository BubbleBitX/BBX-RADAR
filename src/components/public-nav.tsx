"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand";

const links = [
  { href: "/#product", label: "Product" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/docs", label: "Docs" },
];

export function PublicNav({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const dark = tone === "dark";

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b backdrop-blur-md",
        dark ? "border-white/10 bg-[#191B19]/85 text-white" : "border-line/70 bg-canvas/90 text-ink"
      )}
    >
      <div className="container-wide flex h-[72px] items-center justify-between gap-4">
        <BrandMark tone={dark ? "light" : "dark"} />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {links.map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "rounded-full px-4 py-2 text-sm transition-colors",
                  dark
                    ? active ? "text-white" : "text-white/70 hover:text-white"
                    : active ? "text-ink" : "text-ink-muted hover:text-ink"
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link href="/login" className={cn("btn-ghost", dark && "text-white/80 hover:text-white hover:bg-white/10")}>
            Sign in
          </Link>
          <Link href="/register" className={cn(dark ? "btn bg-white text-ink hover:bg-white/90" : "btn-primary")}>
            Start tracking
          </Link>
        </div>

        <button
          type="button"
          className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full md:hidden", dark ? "hover:bg-white/10" : "hover:bg-surface-alt")}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open && (
        <div className={cn("border-t md:hidden", dark ? "border-white/10 bg-[#191B19]" : "border-line bg-canvas")}>
          <div className="container-wide flex flex-col gap-1 py-4">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className={cn("rounded-lg px-3 py-2.5 text-sm", dark ? "text-white/80 hover:bg-white/10" : "text-ink-muted hover:bg-surface-alt hover:text-ink")}
              >
                {l.label}
              </Link>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line/60 pt-4">
              <Link href="/login" onClick={() => setOpen(false)} className="btn-secondary w-full">Sign in</Link>
              <Link href="/register" onClick={() => setOpen(false)} className="btn-primary w-full">Start tracking</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
