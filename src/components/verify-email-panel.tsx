"use client";

import { useState } from "react";
import { BadgeCheck, MailWarning } from "lucide-react";

export function VerifyEmailPanel({ verified, email }: { verified: boolean; email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "unconfigured" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function resend() {
    setState("sending");
    setMessage(null);
    try {
      const res = await fetch("/api/auth/verify-email/resend", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Could not send the email.");
      setState(data.data.sent ? "sent" : "unconfigured");
      setMessage(data.data.message);
    } catch (err: unknown) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "Could not send the email.");
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-6">
      <div className="flex items-center gap-2 text-base font-semibold text-ink">
        {verified ? <BadgeCheck size={18} className="text-success" /> : <MailWarning size={18} className="text-warn" />}
        Email verification
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        {verified
          ? `${email} is confirmed. Alert emails and password recovery reach you.`
          : `${email} is not confirmed yet. Confirm it so alert emails and password recovery reach you.`}
      </p>
      {message && (
        <p className="mt-3 text-sm text-ink-muted" role="status">{message}</p>
      )}
      {!verified && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={resend} disabled={state === "sending"} className="btn-primary !py-2.5">
            {state === "sending" ? "Sending…" : "Resend confirmation email"}
          </button>
          <a href="/forgot-password" className="btn-secondary !py-2.5">
            Reset password instead
          </a>
        </div>
      )}
    </div>
  );
}
