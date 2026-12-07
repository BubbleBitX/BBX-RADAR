"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "@/components/brand";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || data.message || "Login failed");
      router.replace("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="grid min-h-screen lg:grid-cols-[1fr_1fr]">
        <div className="flex flex-col px-6 py-8 sm:px-10 lg:px-16">
          <BrandMark />
          <div className="flex flex-1 items-center py-12">
            <div className="w-full max-w-md">
              <p className="eyebrow">Welcome back</p>
              <h1 className="mt-4 font-display text-4xl leading-[0.95] tracking-tight sm:text-5xl">
                Sign in to <span className="italic text-signal">RADAR.</span>
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                Access your watchlists, alerts, and monitoring signals.
              </p>

              {error && (
                <div className="mt-6 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
                  {error}
                </div>
              )}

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
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className="label">Password</label>
                    <Link href="/forgot-password" className="text-xs font-medium text-ink-muted underline-offset-4 hover:text-signal hover:underline">
                      Forgot password?
                    </Link>
                  </div>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input"
                    autoComplete="current-password"
                    required
                  />
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
                  {loading ? "Signing in..." : "Sign in"}
                </button>
              </form>

              <p className="mt-6 text-sm text-ink-muted">
                Don&apos;t have an account?{" "}
                <Link href="/register" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:text-signal">
                  Create one
                </Link>
              </p>

              <div className="mt-8">
                <p className="text-xs font-semibold text-ink-muted uppercase tracking-wider">Or continue with</p>
                <div className="mt-3 flex gap-3">
                  <a href="/api/auth/whop/authorize" className="flex-1 inline-flex items-center justify-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink hover:bg-surface-alt transition-colors">
                    <span className="text-[20px]">🛍️</span> Whop
                  </a>
                  <a href="/api/auth/discord/authorize" className="flex-1 inline-flex items-center justify-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink hover:bg-surface-alt transition-colors">
                    <span className="text-[20px]">💬</span> Discord
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="hidden border-l border-line bg-surface-alt/50 lg:flex lg:flex-col lg:justify-between lg:p-12">
          <div />
          <div className="max-w-md">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-signal/20 bg-signal-soft text-signal">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.5" opacity="0.45" />
                <path d="M12 12L16.5 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="16.8" cy="7.2" r="1.2" fill="currentColor" />
              </svg>
            </div>
            <p className="mt-6 font-display text-3xl leading-snug text-ink">
              Track the signal. <span className="italic text-ink-muted">Miss the noise.</span>
            </p>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">
              RADAR monitors availability, price changes, and restocks across your watchlists — delivering clear alerts when it matters.
            </p>
          </div>
          <p className="text-xs text-ink-muted">BUBBLEBITX RADAR &middot; Retail intelligence</p>
        </div>
      </div>
    </div>
  );
}
