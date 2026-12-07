import Link from "next/link";
import { cn } from "@/lib/utils";

type BrandMarkProps = {
  className?: string;
  tone?: "dark" | "light";
  href?: string;
};

export function BrandMark({ className, tone = "dark", href = "/" }: BrandMarkProps) {
  const light = tone === "light";
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-3", className)} aria-label="BUBBLEBITX RADAR home">
      <span
        className={cn(
          "relative inline-flex h-9 w-9 items-center justify-center rounded-full border",
          light ? "border-white/20 bg-white/10 text-white" : "border-ink/10 bg-white text-signal"
        )}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.5" opacity="0.45" />
          <path d="M12 3.5V7M20.5 12H17M12 20.5V17M3.5 12H7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M12 12L16.5 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16.8" cy="7.2" r="1.2" fill="currentColor" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={cn("text-[10px] font-semibold uppercase tracking-[0.28em]", light ? "text-white/60" : "text-ink-muted")}>
          Bubblebitx
        </span>
        <span className={cn("font-display text-[1.55rem] italic tracking-tight", light ? "text-white" : "text-ink")}>
          Radar
        </span>
      </span>
    </Link>
  );
}
