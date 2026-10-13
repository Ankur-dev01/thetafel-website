// lib/fees/calculate.ts — pure fee maths (no I/O). See docs/FEE_RULE.md.

import { PLATFORM_FEE_RATE_BPS, PLATFORM_VAT_RATE_BPS } from './config'

export type FeeCalculation =
  | {
      ok: true
      baseCents: number
      rateBps: number
      feeCents: number
      vatCents: number
      totalFeeCents: number
    }
  | { ok: false; reason: 'zero_fee' | 'fee_exceeds_payment' | 'invalid_base'; baseCents: number; rateBps: number }

/** Integer round-half-up of (value * bps / 10_000). */
export function applyBpsHalfUp(valueCents: number, bps: number): number {
  return Math.floor((valueCents * bps + 5000) / 10_000)
}

/**
 * Fee on `baseCents` = food and drink incl. the restaurant's VAT, EXCLUDING delivery fees and tips.
 * `paymentAmountCents` is what the guest is actually charged (base + any delivery/tip); the fee must
 * stay below it, otherwise no fee is taken.
 */
export function calculatePlatformFee(
  baseCents: number,
  paymentAmountCents: number = baseCents,
): FeeCalculation {
  const rateBps = PLATFORM_FEE_RATE_BPS
  if (!Number.isInteger(baseCents) || baseCents <= 0) {
    return { ok: false, reason: 'invalid_base', baseCents, rateBps }
  }
  const feeCents = applyBpsHalfUp(baseCents, rateBps)
  const vatCents = applyBpsHalfUp(feeCents, PLATFORM_VAT_RATE_BPS)
  const totalFeeCents = feeCents + vatCents
  if (totalFeeCents <= 0) return { ok: false, reason: 'zero_fee', baseCents, rateBps }
  if (totalFeeCents >= paymentAmountCents) {
    return { ok: false, reason: 'fee_exceeds_payment', baseCents, rateBps }
  }
  return { ok: true, baseCents, rateBps, feeCents, vatCents, totalFeeCents }
}
