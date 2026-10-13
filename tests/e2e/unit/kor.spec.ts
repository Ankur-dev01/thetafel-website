// FEE-1 U5: KOR (small-business VAT exemption). No VAT on anything The Tafel itself bills.
// Pure checks: no browser, DB or Mollie.
import { test, expect } from '@playwright/test'
import nl from '../../../messages/nl.json'
import en from '../../../messages/en.json'
import { KOR_EXEMPT, PLATFORM_VAT_RATE_BPS } from '../../../lib/fees/config'
import * as taxConfig from '../../../lib/tax/config'
import { applyVat, getMonthlyNetCents, formatMollieAmount, TIER_MONTHLY_CENTS } from '../../../lib/pricing/subscription'
import { receiptAmountLines } from '../../../lib/dashboard/billing/receiptLines'

type Json = { [k: string]: Json | string }
function* strings(o: Json | string, path = ''): Generator<[string, string]> {
  if (typeof o === 'string') yield [path, o]
  else for (const [k, v] of Object.entries(o)) yield* strings(v, path ? `${path}.${k}` : k)
}

test.describe('one switch', () => {
  test('KOR_EXEMPT drives the VAT rate; the shared tax config re-exports the same values', () => {
    expect(KOR_EXEMPT).toBe(true)
    expect(PLATFORM_VAT_RATE_BPS).toBe(0)
    expect(taxConfig.KOR_EXEMPT).toBe(KOR_EXEMPT)
    expect(taxConfig.PLATFORM_VAT_RATE_BPS).toBe(PLATFORM_VAT_RATE_BPS)
  })
})

test.describe('subscription amounts (no VAT added)', () => {
  test('Plus is exactly EUR 47.00 and Premium exactly EUR 97.00', () => {
    expect(TIER_MONTHLY_CENTS.plus).toBe(4700)
    expect(TIER_MONTHLY_CENTS.premium).toBe(9700)
    for (const tier of ['plus', 'premium'] as const) {
      const v = applyVat(getMonthlyNetCents(tier))
      expect(v.vatCents).toBe(0)
      expect(v.grossCents).toBe(TIER_MONTHLY_CENTS[tier])
      expect(v.vatRateBps).toBe(0)
    }
    expect(formatMollieAmount(applyVat(4700).grossCents)).toBe('47.00')
    expect(formatMollieAmount(applyVat(9700).grossCents)).toBe('97.00')
  })
  test('one-time QR fees carry no VAT either', () => {
    expect(applyVat(11900)).toMatchObject({ vatCents: 0, grossCents: 11900 })
  })
})

test.describe('invoice amount lines', () => {
  const base = { currency: 'EUR', grossCents: 4700, netCents: 4700, vatCents: 0, vatRateBps: 0 }
  test('a KOR invoice has no VAT rate or VAT amount, total = amount, and the KOR sentence (nl)', () => {
    const r = receiptAmountLines({ ...base, locale: 'nl' })
    expect(r.rows).toHaveLength(1)
    expect(r.rows[0].value).toContain('47,00')
    expect(r.rows.map((x) => x.label).join(' ')).not.toMatch(/btw|vat/i)
    expect(r.korNote).toBe('Vrijgesteld van btw op grond van de kleineondernemersregeling (KOR).')
  })
  test('same in English', () => {
    const r = receiptAmountLines({ ...base, locale: 'en' })
    expect(r.rows).toHaveLength(1)
    expect(r.rows.map((x) => x.label).join(' ')).not.toMatch(/vat/i)
    expect(r.korNote).toBe('Exempt from VAT under the Dutch small business scheme (KOR).')
  })
  test('an existing invoice charged with 21% keeps its VAT lines and gets no KOR sentence', () => {
    const r = receiptAmountLines({ locale: 'nl', currency: 'EUR', grossCents: 5687, netCents: 4700, vatCents: 987, vatRateBps: 2100 })
    expect(r.rows.map((x) => x.label)).toEqual(['Bedrag excl. btw', 'Btw 21%', 'Totaal incl. btw'])
    expect(r.korNote).toBeNull()
  })
})

test.describe('no "excl. VAT" next to The Tafel prices', () => {
  const EXCL = /excl\.?\s*(btw|vat)|exclusief\s*btw|excluding\s*(vat|btw)|ex\.?\s*btw|incl\.?\s*(btw|vat)/i
  for (const [name, catalog] of [['nl', nl], ['en', en]] as const) {
    test(`${name}: pricing cards, onboarding plan picker and dashboard billing say nothing about VAT`, () => {
      const offenders: string[] = []
      for (const [path, text] of strings(catalog as unknown as Json)) {
        const own =
          path.startsWith('home.pricing') ||
          path.startsWith('onboarding.subscription') ||
          path.startsWith('dashboard.settings.billing')
        if (own && EXCL.test(text)) offenders.push(`${path}: ${text}`)
      }
      expect(offenders).toEqual([])
    })
  }
})
