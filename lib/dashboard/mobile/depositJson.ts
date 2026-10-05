// lib/dashboard/mobile/depositJson.ts
//
// The `deposit` object the app receives on every booking (list, detail, Today).
// Status comes from the same derivation as the website's booking-detail
// timeline (deriveDepositDeliveryState); the "deduct from the bill" line is the
// locked BATCH-6 copy and is only present while the deposit is held (paid).

import { deriveDepositDeliveryState, type DepositDeliveryState } from '@/lib/dashboard/bookings/depositState'

export type DepositJson = {
  amount_cents: number
  currency: string
  /** paid | pending | refunded | kept | refund_failed (+ failed when the payment itself failed) */
  status: Exclude<DepositDeliveryState, 'not_required'>
  /** nl/en copy for staff; null unless status === 'paid'. */
  line: { nl: string; en: string } | null
}

function formatAmount(cents: number, locale: 'nl' | 'en'): string {
  const fixed = (cents / 100).toFixed(2)
  return locale === 'nl' ? fixed.replace('.', ',') : fixed
}

export function depositLine(cents: number, currency: string): { nl: string; en: string } {
  const sym = currency === 'EUR' ? '€' : `${currency} `
  return {
    nl: `Aanbetaling ${sym}${formatAmount(cents, 'nl')} — verrekenen met de rekening`,
    en: `Deposit ${sym}${formatAmount(cents, 'en')} — deduct from the bill`,
  }
}

export function buildDepositJson(input: {
  amountCents: number | null
  currency: string | null
  intentStatus: string | null
  bookingStatus: string
  cancelledBy: string | null
  cancellationReason: string | null
  attendedAt: string | null
}): DepositJson | null {
  const state = deriveDepositDeliveryState({
    amountCents: input.amountCents,
    intentStatus: input.intentStatus,
    bookingStatus: input.bookingStatus,
    cancelledBy: input.cancelledBy,
    cancellationReason: input.cancellationReason,
    attendedAt: input.attendedAt,
  })
  if (state === 'not_required' || input.amountCents === null) return null
  const currency = input.currency || 'EUR'
  return {
    amount_cents: input.amountCents,
    currency,
    status: state,
    line: state === 'paid' ? depositLine(input.amountCents, currency) : null,
  }
}
