"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand";

export default function VerifyEmailClient() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<"checking" | "ok" | "already" | "error">("checking");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (token.length < 16) {
      setState("error");
      setMessage("This confirmation link is incomplete.");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setState("error");
          setMessage(data.error?.message || "This link could not be confirmed.");
          return;
        }
        setState(data.data.alreadyVerified ? "already" : "ok");
        setMessage(data.data.message);
      } catch {
        if (!cancelled) {
          setState("error");
          setMessage("Network error. Please try again.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const heading =
    state === "ok" ? "Email confirmed" : state === "already" ? "Already confirmed" : state === "error" ? "Could not confirm" : "Confirming…";

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-6 py-8 sm:px-10">
        <BrandMark />
        <div className="flex flex-1 items-center py-12">
          <div className="w-full">
            <p className="eyebrow">Email verification</p>
            <h1 className="mt-4 font-display text-4xl leading-[0.95] tracking-tight sm:text-5xl">{heading}</h1>
            {message && (
              <p className={state === "error" ? "mt-6 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger" : "mt-6 text-sm leading-relaxed text-ink-muted"} role="status">
                {message}
              </p>
            )}
            <div className="mt-8 flex gap-3">
              <Link href="/dashboard" className="btn-primary !py-3">
                Go to dashboard
              </Link>
              {state === "error" && (
                <Link href="/login" className="btn-secondary !py-3">
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}