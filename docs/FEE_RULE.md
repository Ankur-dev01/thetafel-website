# The Tafel platform fee (FEE-1)

Locked rule, decided by Ankur. Constants live in `lib/fees/config.ts` (nowhere else).

## Applies to
Online and takeaway orders paid online through The Tafel: takeaway, QR "pay now", later self-delivery
(same code path: `lib/fees/createOrderPayment.ts`).

## Does not apply to
Booking deposits, QR pay-at-table, subscription payments. Those never pass through `createOrderPayment`.

## Base
What the guest pays for food and drink, **including** VAT. Excludes delivery fees and tips. Always the
server-side order total, never a client value.

## Fee
`fee_cents = round_half_up(base_cents x 500 / 10000)`, **no VAT** (KOR, `KOR_EXEMPT = true`, VAT 0 bps),
`total_fee_cents = fee_cents`. If the total fee is 0 or >= the payment amount, no fee is taken and the
ledger row is `failed` with the reason in `details`.

| Case | Food & drink | Delivery | Tip | Base | Fee 5% (= total) | Restaurant receives |
|---|---|---|---|---|---|---|
| A. Takeaway | 40.00 | | | 40.00 | 2.00 | 38.00 |
| B. Delivery fee | 40.00 | 3.50 | | 40.00 | 2.00 | 41.50 |
| C. Tip | 40.00 | | 4.00 | 40.00 | 2.00 | 42.00 |
| D. Rounding | 12.35 | | | 12.35 | 0.62 | 11.73 |

"Restaurant receives" is before Mollie's own processing costs. Tested in `tests/e2e/unit/platform-fee.spec.ts`.

## Ledger (`platform_fees`)
`pending` at payment creation -> `collected` (webhook paid) or `failed` (failed/expired/canceled).
Full refund -> `owed_to_restaurant` (collected fee; Mollie application fees are non-refundable, so it is
credited on the monthly fee statement) or `reversed` (fee never collected). Partial refunds: `TODO(partial-refund)`.

## KOR
The Tafel bills no VAT on the fee, subscriptions or invoices. Restaurants' own VAT (9% / 21%) on guest
orders is unchanged.

## KOR on The Tafel's own billing (FEE-1 U5)
`KOR_EXEMPT` in `lib/fees/config.ts` (re-exported by `lib/tax/config.ts`) is the single switch. While it is true,
`VAT_RATE_BPS` (lib/pricing/subscription.ts) is 0: subscriptions charge exactly EUR 47.00 / EUR 97.00, one-time QR
fees carry no VAT, new invoices (`TFL-YYYY-NNNNNN`) show no VAT lines, total = amount, plus the KOR sentence. The KVK
number and VAT ID stay on the invoice. Invoices for payments charged with VAT before the KOR keep their VAT lines
(their `payments.vat_rate_bps` snapshot is > 0). Restaurants' own 9% / 21% VAT on guest orders is unaffected.
