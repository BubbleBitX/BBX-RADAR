"use client";

import { useMemo, useState } from "react";
import { calculateMargin } from "@/lib/margin";

function toNumberOrNull(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function money(value: number | null) {
  if (value === null) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

export function MarginCalculator({ suggestedResale }: { suggestedResale: number | null }) {
  const [form, setForm] = useState({
    purchasePrice: "",
    expectedResalePrice: suggestedResale !== null ? String(suggestedResale) : "",
    shipping: "",
    taxes: "",
    platformCommissionPct: "",
    otherExpenses: "",
  });

  const result = useMemo(
    () =>
      calculateMargin({
        purchasePrice: toNumberOrNull(form.purchasePrice),
        expectedResalePrice: toNumberOrNull(form.expectedResalePrice),
        shipping: toNumberOrNull(form.shipping),
        taxes: toNumberOrNull(form.taxes),
        platformCommissionPct: toNumberOrNull(form.platformCommissionPct),
        otherExpenses: toNumberOrNull(form.otherExpenses),
      }),
    [form],
  );

  const fields: { key: keyof typeof form; label: string; hint?: string }[] = [
    { key: "purchasePrice", label: "Purchase price", hint: "What you pay to acquire it" },
    { key: "expectedResalePrice", label: "Expected resale price", hint: "Your assumption" },
    { key: "shipping", label: "Shipping" },
    { key: "taxes", label: "Taxes / fees" },
    { key: "platformCommissionPct", label: "Platform commission %" },
    { key: "otherExpenses", label: "Other expenses" },
  ];

  return (
    <section className="panel p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold">Margin calculator</h2>
          <p className="text-sm text-muted">Estimate margin from your own assumptions. Nothing is saved or shared.</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <label key={field.key} className="block">
            <span className="label">{field.label}</span>
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form[field.key]}
              onChange={(e) => setForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
              aria-describedby={field.hint ? `${field.key}-hint` : undefined}
            />
            {field.hint && <span id={`${field.key}-hint`} className="mt-1 block text-xs text-muted">{field.hint}</span>}
          </label>
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-line bg-surface-alt/50 p-4">
        {!result.complete ? (
          <p className="text-sm text-muted">
            Add {result.missing.includes("purchasePrice") ? "a purchase price" : ""}
            {result.missing.length === 2 ? " and " : ""}
            {result.missing.includes("expectedResalePrice") ? "an expected resale price" : ""} to calculate a margin.
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs uppercase tracking-wider text-muted">Total cost</dt>
              <dd className="mt-1 font-medium">{money(result.totalCost)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-muted">Gross difference</dt>
              <dd className="mt-1 font-medium">{money(result.grossDifference)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-muted">Net margin</dt>
              <dd className={`mt-1 font-medium ${(result.netMargin ?? 0) < 0 ? "text-danger" : "text-success"}`}>{money(result.netMargin)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-muted">Margin %</dt>
              <dd className={`mt-1 font-medium ${(result.marginPct ?? 0) < 0 ? "text-danger" : "text-success"}`}>
                {result.marginPct === null ? "—" : `${result.marginPct.toFixed(1)}%`}
              </dd>
            </div>
          </dl>
        )}
        <p className="mt-3 text-xs text-muted">
          Estimates only. Fees, tax treatment, returns, and demand vary — this is not a profit guarantee.
        </p>
      </div>
    </section>
  );
}
