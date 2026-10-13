// Pure checks for the platform fee rule (docs/FEE_RULE.md): no browser, no DB, no Mollie.
import { test, expect } from '@playwright/test'
import { calculatePlatformFee } from '../../../lib/fees/calculate'
import { KOR_EXEMPT, PLATFORM_FEE_RATE_BPS, PLATFORM_VAT_RATE_BPS } from '../../../lib/fees/config'

test.describe('fee config', () => {
  test('5% and KOR exempt (no VAT)', () => {
    expect(PLATFORM_FEE_RATE_BPS).toBe(500)
    expect(KOR_EXEMPT).toBe(true)
    expect(PLATFORM_VAT_RATE_BPS).toBe(0)
  })
})

test.describe('worked examples A-D', () => {
  // [case, food&drink (= base), payment charged, fee = total, restaurant receives]
  const cases: Array<[string, number, number, number, number]> = [
    ['A takeaway', 4000, 4000, 200, 3800],
    ['B with a delivery fee of 3.50 (not in the base)', 4000, 4350, 200, 4150],
    ['C with a tip of 4.00 (not in the base)', 4000, 4400, 200, 4200],
    ['D rounding 12.35 -> 0.62', 1235, 1235, 62, 1173],
  ]
  for (const [name, base, paid, fee, receives] of cases) {
    test(name, () => {
      const r = calculatePlatformFee(base, paid)
      expect(r.ok).toBe(true)
      if (!r.ok) return
      expect(r.baseCents).toBe(base)
      expect(r.feeCents).toBe(fee)
      expect(r.vatCents).toBe(0)
      expect(r.totalFeeCents).toBe(fee)
      expect(paid - r.totalFeeCents).toBe(receives)
    })
  }
})

test.describe('guards and rounding edges', () => {
  test('0.10 base gives a 0.01 fee', () => {
    const r = calculatePlatformFee(10)
    expect(r.ok && r.totalFeeCents).toBe(1)
  })
  test('rounds half up at the .5 boundary (0.30 -> 0.015 -> 0.02)', () => {
    const r = calculatePlatformFee(30)
    expect(r.ok && r.totalFeeCents).toBe(2)
  })
  test('a base too small for a cent takes no fee (zero_fee)', () => {
    expect(calculatePlatformFee(9)).toMatchObject({ ok: false, reason: 'zero_fee' })
    expect(calculatePlatformFee(1)).toMatchObject({ ok: false, reason: 'zero_fee' })
  })
  test('a fee >= the payment amount takes no fee', () => {
    expect(calculatePlatformFee(1000, 50)).toMatchObject({ ok: false, reason: 'fee_exceeds_payment' })
    expect(calculatePlatformFee(1000, 40)).toMatchObject({ ok: false, reason: 'fee_exceeds_payment' })
  })
  test('invalid bases are rejected', () => {
    for (const b of [0, -5, 12.5, NaN]) {
      expect(calculatePlatformFee(b)).toMatchObject({ ok: false, reason: 'invalid_base' })
    }
  })
  test('the 1.00 real-test order gives a 0.05 fee', () => {
    const r = calculatePlatformFee(100)
    expect(r.ok && r.totalFeeCents).toBe(5)
  })
})
