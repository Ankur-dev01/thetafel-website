// Pure: which amount lines an invoice / receipt shows. No server-only imports so it is unit-testable.
//
// KOR (kleineondernemersregeling): The Tafel may not charge VAT, so new documents show NO VAT rate or VAT
// amount, the total equals the amount, and the exemption sentence is printed. Documents for payments that
// were charged WITH VAT before the KOR (snapshotted vatRateBps > 0) keep their original lines.

import { KOR_EXEMPT } from '@/lib/tax/config'

export type ReceiptLocale = 'nl' | 'en'

const TEXT = {
  nl: {
    net: 'Bedrag excl. btw',
    vat: (pct: string) => `Btw ${pct}%`,
    total: 'Totaal incl. btw',
    totalKor: 'Totaal',
    kor: 'Vrijgesteld van btw op grond van de kleineondernemersregeling (KOR).',
  },
  en: {
    net: 'Amount excl. VAT',
    vat: (pct: string) => `VAT ${pct}%`,
    total: 'Total incl. VAT',
    totalKor: 'Total',
    kor: 'Exempt from VAT under the Dutch small business scheme (KOR).',
  },
} as const

export function money(cents: number, currency: string, locale: ReceiptLocale): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    style: 'currency',
    currency: currency || 'EUR',
  }).format(cents / 100)
}

export type AmountLines = {
  rows: { label: string; value: string; strong?: boolean; ruleAbove?: boolean }[]
  /** The KOR exemption sentence, or null for a legacy invoice that shows VAT. */
  korNote: string | null
}

export function receiptAmountLines(input: {
  locale: ReceiptLocale
  currency: string
  grossCents: number
  netCents: number
  vatCents: number
  vatRateBps: number
}): AmountLines {
  const t = TEXT[input.locale]
  const m = (c: number) => money(c, input.currency, input.locale)
  if (KOR_EXEMPT && input.vatRateBps === 0) {
    return { rows: [{ label: t.totalKor, value: m(input.grossCents), strong: true }], korNote: t.kor }
  }
  return {
    rows: [
      { label: t.net, value: m(input.netCents) },
      { label: t.vat(String(input.vatRateBps / 100)), value: m(input.vatCents) },
      { label: t.total, value: m(input.grossCents), strong: true, ruleAbove: true },
    ],
    korNote: null,
  }
}
