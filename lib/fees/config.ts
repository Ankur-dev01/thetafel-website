// lib/fees/config.ts
//
// The ONE place for The Tafel's own pricing constants. No hard-coded fee rate or VAT
// anywhere else (docs/FEE_RULE.md).
//
// KOR: The Tafel is registered for the Dutch small-business VAT exemption
// (kleineondernemersregeling), so it may not charge VAT on anything it bills itself:
// the platform fee, subscriptions and invoices. If revenue ever passes the KOR limit,
// set KOR_EXEMPT = false and the VAT rate below applies everywhere that reads this file.

/** Flat platform fee on online / takeaway orders paid through The Tafel: 5%. */
export const PLATFORM_FEE_RATE_BPS = 500

/** Registered for the KOR (small-business VAT exemption). */
export const KOR_EXEMPT = true

/** VAT rate (basis points) on The Tafel's own billing once KOR no longer applies. */
export const PLATFORM_VAT_RATE_BPS_WHEN_NOT_EXEMPT = 2100

/** VAT rate actually applied to The Tafel's own billing: 0 while KOR_EXEMPT. */
export const PLATFORM_VAT_RATE_BPS = KOR_EXEMPT ? 0 : PLATFORM_VAT_RATE_BPS_WHEN_NOT_EXEMPT
