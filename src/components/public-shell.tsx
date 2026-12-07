import type { ReactNode } from "react";
import { PublicNav } from "./public-nav";
import { PublicFooter } from "./public-footer";

export function PublicShell({ children, navTone = "light" }: { children: ReactNode; navTone?: "light" | "dark" }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <PublicNav tone={navTone} />
      <main>{children}</main>
      <PublicFooter />
    </div>
  );
}
