"use client";

import Link from "next/link";
import { useState } from "react";
import { BrandMark } from "@/components/brand";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Something went wrong. Try again.");
      setSent(data.data.message);
      setDevLink(data.data.devResetUrl ?? null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-6 py-8 sm:px-10">
        <BrandMark />
        <div className="flex flex-1 items-center py-12">
          <div className="w-full">
            <p className="eyebrow">Account recovery</p>
            <h1 className="mt-4 font-display text-4xl leading-[0.95] tracking-tight sm:text-5xl">
              Reset your <span className="italic text-signal">password.</span>
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">
              Enter your email and we&apos;ll send a link to choose a new password. The link works once and expires shortly.
            </p>

            {error && (
              <div className="mt-6 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
                {error}
              </div>
            )}

            {sent ? (
              <div className="mt-6 space-y-3 rounded-xl border border-line bg-surface px-4 py-4 text-sm" role="status">
                <p className="text-ink">{sent}</p>
                {devLink && (
                  <p className="text-ink-muted">
                    Email delivery is not configured, so here is your reset link for this environment:{" "}
                    <Link href={devLink} className="font-medium text-signal underline underline-offset-4">
                      open reset link
                    </Link>
                  </p>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-8 space-y-4">
                <div>
                  <label htmlFor="email" className="label">Email address</label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input"
                    autoComplete="email"
                    required
                    autoFocus
                  />
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
                  {loading ? "Sending..." : "Send reset link"}
                </button>
              </form>
            )}

            <p className="mt-6 text-sm text-ink-muted">
              <Link href="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:text-signal">
                Back to sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}