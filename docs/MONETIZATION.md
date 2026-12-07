# BUBBLEBITX RADAR — Monetization Model

Two revenue lines. One is live-capable today (subscriptions); the other is plumbing-ready and switches on the
moment an affiliate program approves the account (outbound clicks).

```
Monthly revenue = Subscription MRR + Affiliate commission
```

Every number below is an estimate derived from declared assumptions. Nothing here is a booked payout, and the
product never invents a conversion.

## 1. Subscription revenue (primary)

```
MRR        = Σ (plan price × paying customers on that plan)
ARPU       = MRR / paying customers
LTV        = ARPU × gross margin / monthly churn
Payback    = CAC / (ARPU × gross margin)
Break-even = fixed monthly costs / (ARPU × gross margin − variable cost per customer)
```

| Plan | Price | Tracked products | Watchlists | Check interval | History |
|---|---|---|---|---|---|
| Free | $0 | 25 | 3 | 60 min | 7 days |
| Pro | $19.99 | 250 | 10 | 15 min | 180 days |
| Elite | $39.99 | 5,000 | 100 | 5 min | 730 days |

At the modelled assumptions (85% gross margin, 4.5% monthly churn):

- LTV at Pro price = `19.99 × 0.85 / 0.045` = **$377.59**
- Payback on a $25 CAC = `25 / (19.99 × 0.85)` = **1.47 months**
- Break-even = `750 / (19.99 × 0.85 − 0.90)` = **47 paying customers**

The free tier is deliberately useful (25 products) because tracking creates the habit; the paid jump is monitoring
frequency, history depth, rules, Discord, and API access — things a daily deal hunter outgrows.

## 2. Affiliate revenue (margin booster)

```
EPC          = click→purchase rate × average order value × commission rate
Commission   = outbound clicks × EPC
```

Defaults: 3.5% conversion, $65 AOV, 3% commission → **EPC ≈ $0.068** per outbound click.

| Monthly outbound clicks | Est. GMV | Est. commission |
|---|---|---|
| 1,000 | $2,275 | $68.25 |
| 10,000 | $22,750 | $682.50 |
| 100,000 | $227,500 | $6,825.00 |

Affiliate is roughly 3.4% of subscription revenue at a 1:10 click-per-customer ratio. It pays for infrastructure and
ads; it should never be the reason the product exists.

## 3. Blended examples

| Paying customers | MRR | Monthly clicks | Affiliate | Total |
|---|---|---|---|---|
| 10 | $199.90 | 1,000 | $68.25 | $268.15 |
| 100 | $1,999.00 | 10,000 | $682.50 | $2,681.50 |
| 1,000 | $19,990.00 | 100,000 | $6,825.00 | $26,815.00 |

These assume every customer is on Pro. A realistic mix (Free/Pro/Elite) shifts ARPU; the admin page recomputes it from
real subscriptions.

## Implementation map

| Piece | Location |
|---|---|
| Plan prices and entitlements | `src/db/seed.ts` (run `npm run db:seed`) |
| Entitlement enforcement | `src/lib/entitlements.ts` |
| Affiliate URL tagging | `src/lib/affiliate.ts` |
| Click capture | `src/app/go/[productId]/route.ts` → `affiliate_clicks` |
| Revenue math | `src/lib/revenue-model.ts` |
| Live dashboard | `/admin/revenue` |

## Configuration

```bash
AFFILIATE_AMAZON_TAG=bubblebitx-20
AFFILIATE_EBAY_CAMPAIGN_ID=5338xxxxxx
AFFILIATE_CLICK_TRACKING=on
```

Leave a tag empty and links pass through untagged — the product still works, it just earns nothing on that click.

## Guardrails

1. **Disclosure is mandatory** on every tagged link (`AFFILIATE_DISCLOSURE`).
2. **Only approved programs** may be tagged. An unapproved tag gets the account terminated.
3. **No fabricated conversions.** We record clicks; commissions arrive from the retailer and are reconciled outside
   the product. The dashboard labels everything as an estimate.
4. **No price-data resale.** Affiliate APIs grant traffic-driving rights, not redistribution rights.
5. **Attribution is best-effort.** A failed click insert never blocks the shopper.
6. **Price display honesty.** The UI shows observation timestamps and never presents a cached price as live.

## What to tune first

1. **Conversion rate** — measure it per program once real traffic exists; 3.5% is a planning number, not a fact.
2. **Churn** — the largest lever on LTV. If monthly churn is 8%, LTV halves.
3. **Plan mix** — push Pro as the default; Elite exists to anchor it.
4. **Fixed costs** — currently modelled at $750/month (hosting, email, tooling).
