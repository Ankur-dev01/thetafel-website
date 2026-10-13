import { PLATFORM_VAT_RATE_BPS } from '@/lib/tax/config';

export type SubscriptionTier = 'starter' | 'plus' | 'premium';
export type QrPlan = 'basic' | 'premium';

/** Monthly subscription price in cents (charged after 84-day trial). */
export const TIER_MONTHLY_CENTS: Record<SubscriptionTier, number> = {
  starter: 0,
  plus: 4700,    // €47/month
  premium: 9700, // €97/month
} as const;

/** Starter free-tier booking ceiling per calendar month. */
export const STARTER_MONTHLY_BOOKING_LIMIT = 30;

/** One-time QR setup fee in cents, by chosen QR plan. */
export const QR_SETUP_CENTS: Record<QrPlan, number> = {
  basic: 11900,   // €119
  premium: 26900, // €269
} as const;

/** Tables included in the QR setup fee. Beyond this count, each extra QR table costs EXTRA_QR_TABLE_CENTS. */
export const QR_INCLUDED_TABLES = 20;

/** Per-table fee in cents for QR setup on tables beyond QR_INCLUDED_TABLES. */
export const EXTRA_QR_TABLE_CENTS = 1100; // €11

/** Free-trial length in days from subscription creation. */
export const TRIAL_DAYS = 84;

export interface PricingInput {
  tier: SubscriptionTier | null;
  qrPlan: QrPlan | null;
  /** Count of tables with is_qr_enabled = true (after soft-delete filter). */
  qrTableCount: number;
}

export interface PricingBreakdown {
  tier: SubscriptionTier | null;
  monthlyCents: number;
  qrPlan: QrPlan | null;
  qrSetupCents: number;
  qrTableCount: number;
  extraQrTableCount: number;
  extraQrTableCents: number;
  totalDueTodayCents: number;
}

/**
 * One-time charges (QR setup + extra QR tables) ONLY apply when `qrPlan` is set.
 * If `qrPlan` is null, both qrSetupCents and extraQrTableCents are 0 regardless
 * of qrTableCount. (No QR plan = no QR setup = no table limit.)
 */
export function calculatePricing(input: PricingInput): PricingBreakdown {
  const { tier, qrPlan, qrTableCount } = input;

  const monthlyCents = tier ? TIER_MONTHLY_CENTS[tier] : 0;

  let qrSetupCents = 0;
  let extraQrTableCount = 0;
  let extraQrTableCents = 0;

  if (qrPlan) {
    qrSetupCents = QR_SETUP_CENTS[qrPlan];
    extraQrTableCount = Math.max(0, qrTableCount - QR_INCLUDED_TABLES);
    extraQrTableCents = extraQrTableCount * EXTRA_QR_TABLE_CENTS;
  }

  const totalDueTodayCents = qrSetupCents + extraQrTableCents;

  return {
    tier,
    monthlyCents,
    qrPlan,
    qrSetupCents,
    qrTableCount,
    extraQrTableCount,
    extraQrTableCents,
    totalDueTodayCents,
  };
}

/** Format cents as a euro string ("€47", "€11,50"). Integer cents render without decimals. */
export function formatEuros(cents: number, locale: 'nl' | 'en' = 'nl'): string {
  if (cents % 100 === 0) {
    return `€${cents / 100}`;
  }
  const euros = (cents / 100).toFixed(2);
  return locale === 'nl' ? `€${euros.replace('.', ',')}` : `€${euros}`;
}

/**
 * VAT (BTW) rate in basis points that The Tafel charges on its OWN billing. 0 while the KOR
 * (small-business exemption) applies: single switch in lib/fees/config.ts. 2100 = 21% if KOR ever ends.
 *
 * Snapshot this rate onto each subscription / payment row at the time of charge
 * so historical records survive any future statutory rate change. D7.1.B adds
 * a `vat_rate_bps` column to `subscriptions` and `payments` for this purpose.
 */
export const VAT_RATE_BPS = PLATFORM_VAT_RATE_BPS;

export interface VatBreakdown {
  netCents: number;
  vatCents: number;
  grossCents: number;
  vatRateBps: number;
}

/**
 * Apply Dutch VAT to a net (ex-VAT) cents amount.
 *
 * Rounding: VAT cents are rounded half-up (Math.round on positive integers).
 * Gross = net + rounded VAT — never round(net × 1.21) directly, because that
 * breaks Mollie's order-line VAT reconciliation (gross must equal net + vat exactly).
 *
 * Use for every restaurant-facing charge: subscriptions, one-time QR setup,
 * extra QR tables, future top-ups. Always pass .grossCents to Mollie.
 *
 * @example
 *   applyVat(11900) // QR Basic €119 net
 *   // → { netCents: 11900, vatCents: 2499, grossCents: 14399, vatRateBps: 2100 }
 */
export function applyVat(netCents: number): VatBreakdown {
  const vatCents = Math.round((netCents * VAT_RATE_BPS) / 10000);
  return {
    netCents,
    vatCents,
    grossCents: netCents + vatCents,
    vatRateBps: VAT_RATE_BPS,
  };
}

/** Net monthly recurring amount in cents for a given tier. */
export function getMonthlyNetCents(tier: SubscriptionTier): number {
  return TIER_MONTHLY_CENTS[tier];
}

/**
 * Build a Mollie payment description (max 255 chars, shown on the customer's
 * bank statement and in the Mollie dashboard).
 *
 * Three shapes:
 * - QR setup: "The Tafel — QR Basic installatie + machtiging"
 * - Verification (no one-time fees, Plus/Premium without QR): "The Tafel — Machtigingsverificatie (wordt direct teruggestort)"
 * - Starter: throws — no Mollie payment for free tier.
 */
export function buildMollieDescription(input: {
  locale: 'nl' | 'en';
  tier: SubscriptionTier;
  qrPlan: QrPlan | null;
  isVerification: boolean;
}): string {
  const { locale, tier, qrPlan, isVerification } = input;
  if (tier === 'starter') {
    throw new Error('buildMollieDescription should not be called for Starter tier');
  }
  if (isVerification) {
    return locale === 'nl'
      ? 'The Tafel — Machtigingsverificatie (wordt direct teruggestort)'
      : 'The Tafel — Mandate verification (refunded immediately)';
  }
  const qrLabel = qrPlan === 'premium' ? 'QR Premium' : 'QR Basic';
  return locale === 'nl'
    ? `The Tafel — ${qrLabel} installatie + machtiging`
    : `The Tafel — ${qrLabel} setup + mandate`;
}

/**
 * Format a cents amount as a Mollie API string ("47.00", "143.99").
 * Mollie requires exactly two decimal places, period separator, no currency symbol.
 * Use for the `amount.value` field on Mollie create() calls.
 *
 * @example
 *   formatMollieAmount(4700)  // "47.00"
 *   formatMollieAmount(14399) // "143.99"
 *   formatMollieAmount(1)     // "0.01"
 */
export function formatMollieAmount(cents: number): string {
  const euros = Math.floor(cents / 100);
  const remainder = Math.abs(cents % 100).toString().padStart(2, '0');
  return `${euros}.${remainder}`;
}

/**
 * Build a Mollie customerSubscription description for the recurring billing line.
 * Shown on the customer's bank statement for every monthly SEPA/card debit.
 *
 * Examples:
 * - Plus tier, NL: "The Tafel — Plus maandabonnement"
 * - Premium tier, EN: "The Tafel — Premium monthly subscription"
 */
export function buildRecurringDescription(input: {
  locale: 'nl' | 'en';
  tier: SubscriptionTier;
}): string {
  const { locale, tier } = input;
  const tierName = tier.charAt(0).toUpperCase() + tier.slice(1);
  return locale === 'nl'
    ? `The Tafel — ${tierName} maandabonnement`
    : `The Tafel — ${tierName} monthly subscription`;
}
