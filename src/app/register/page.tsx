"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "@/components/brand";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Registration failed");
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
              <p className="eyebrow">Get started</p>
              <h1 className="mt-4 font-display text-4xl leading-[0.95] tracking-tight sm:text-5xl">
                Create your <span className="italic text-signal">RADAR</span> account.
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                Start tracking products, set alert rules, and catch signals before they pass.
              </p>

              {error && (
                <div className="mt-6 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-8 space-y-4">
                <div>
                  <label htmlFor="name" className="label">Full name</label>
                  <input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input"
                    autoComplete="name"
                    required
                    autoFocus
                  />
                </div>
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
                  />
                </div>
                <div>
                  <label htmlFor="password" className="label">Password</label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <p className="mt-1.5 text-xs text-ink-muted">Minimum 8 characters.</p>
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
                  {loading ? "Creating account..." : "Create account"}
                </button>
              </form>

              <p className="mt-6 text-sm text-ink-muted">
                Already have an account?{" "}
                <Link href="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:text-signal">
                  Sign in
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
            <div className="space-y-4">
              {[
                { title: "Track what matters", desc: "Build watchlists for products you care about across supported retailers." },
                { title: "Set smart rules", desc: "Define price thresholds, restock triggers, and availability conditions." },
                { title: "Get clear signals", desc: "Receive actionable alerts in your dashboard and connected channels." },
              ].map((item, i) => (
                <div key={item.title} className="flex gap-4 rounded-xl border border-line bg-surface p-4">
                  <div className="font-mono text-xs text-signal pt-0.5">0{i + 1}</div>
                  <div>
                    <div className="text-sm font-medium text-ink">{item.title}</div>
                    <div className="mt-0.5 text-sm text-ink-muted">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-ink-muted">BUBBLEBITX RADAR &middot; Retail intelligence</p>
        </div>
      </div>
    </div>
  );
}
