"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "@/components/brand";

export default function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mismatch = confirm.length > 0 && password !== confirm;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Something went wrong. Try again.");
      setDone(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const invalidLink = token.length < 16;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-6 py-8 sm:px-10">
        <BrandMark />
        <div className="flex flex-1 items-center py-12">
          <div className="w-full">
            <p className="eyebrow">Account recovery</p>
            <h1 className="mt-4 font-display text-4xl leading-[0.95] tracking-tight sm:text-5xl">
              Choose a new <span className="italic text-signal">password.</span>
            </h1>

            {invalidLink && !done && (
              <div className="mt-6 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
                This reset link is incomplete. Request a new one from the{" "}
                <Link href="/forgot-password" className="underline underline-offset-4">reset page</Link>.
              </div>
            )}

            {error && (
              <div className="mt-6 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
                {error}
              </div>
            )}

            {done ? (
              <div className="mt-6 space-y-4 rounded-xl border border-line bg-surface px-4 py-4 text-sm" role="status">
                <p className="text-ink">Your password has been updated. For safety, all other sessions were signed out.</p>
                <Link href="/login" className="btn-primary inline-block !py-3">
                  Sign in
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-8 space-y-4">
                <div>
                  <label htmlFor="password" className="label">New password</label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    autoFocus
                  />
                  <p className="mt-2 text-xs text-ink-muted">At least 8 characters.</p>
                </div>
                <div>
                  <label htmlFor="confirm" className="label">Confirm new password</label>
                  <input
                    id="confirm"
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className="input"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  {mismatch && <p className="mt-2 text-xs text-danger">Passwords do not match.</p>}
                </div>
                <button
                  type="submit"
                  disabled={loading || invalidLink || mismatch || password.length < 8}
                  className="btn-primary w-full !py-3"
                >
                  {loading ? "Updating..." : "Update password"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}