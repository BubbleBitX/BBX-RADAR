export type MarginInput = {
  purchasePrice: number | null;
  expectedResalePrice: number | null;
  shipping: number | null;
  taxes: number | null;
  platformCommissionPct: number | null;
  otherExpenses: number | null;
};

export type MarginResult = {
  complete: boolean;
  missing: string[];
  commissionAmount: number | null;
  totalCost: number | null;
  grossDifference: number | null;
  netMargin: number | null;
  marginPct: number | null;
};

function n(v: number | null): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function round(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Estimated reseller margin from customer-provided assumptions.
 * Never guarantees profit or demand; missing inputs are reported explicitly.
 */
export function calculateMargin(input: MarginInput): MarginResult {
  const missing: string[] = [];
  if (input.purchasePrice === null) missing.push("purchasePrice");
  if (input.expectedResalePrice === null) missing.push("expectedResalePrice");

  if (missing.length > 0) {
    return {
      complete: false,
      missing,
      commissionAmount: null,
      totalCost: null,
      grossDifference: null,
      netMargin: null,
      marginPct: null,
    };
  }

  const purchase = n(input.purchasePrice);
  const resale = n(input.expectedResalePrice);
  const shipping = n(input.shipping);
  const taxes = n(input.taxes);
  const other = n(input.otherExpenses);
  const commissionPct = Math.min(100, Math.max(0, n(input.platformCommissionPct)));
  const commissionAmount = round((resale * commissionPct) / 100);

  const totalCost = round(purchase + shipping + taxes + other);
  const grossDifference = round(resale - purchase);
  const netMargin = round(resale - totalCost - commissionAmount);
  const marginPct = resale > 0 ? round((netMargin / resale) * 100) : null;

  return {
    complete: true,
    missing: [],
    commissionAmount,
    totalCost,
    grossDifference,
    netMargin,
    marginPct,
  };
}

export function marginInputFromForm(form: Record<string, string>): MarginInput {
  const parse = (v: string | undefined) => {
    if (v === undefined || v.trim() === "") return null;
    const num = Number(v);
    return Number.isFinite(num) ? num : null;
  };
  return {
    purchasePrice: parse(form.purchasePrice),
    expectedResalePrice: parse(form.expectedResalePrice),
    shipping: parse(form.shipping),
    taxes: parse(form.taxes),
    platformCommissionPct: parse(form.platformCommissionPct),
    otherExpenses: parse(form.otherExpenses),
  };
}
