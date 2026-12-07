import type { ReactNode } from "react";
import { PublicShell } from "./public-shell";

type Props = {
  eyebrow: string;
  title: ReactNode;
  description: string;
  children?: ReactNode;
};

export function MarketingPage({ eyebrow, title, description, children }: Props) {
  return (
    <PublicShell>
      <section className="border-b border-line section-pad">
        <div className="container-wide">
          <div className="max-w-3xl">
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="display-1 mt-4 font-normal">{title}</h1>
            <p className="body-lead mt-5 max-w-2xl">{description}</p>
          </div>
        </div>
      </section>
      {children}
    </PublicShell>
  );
}
