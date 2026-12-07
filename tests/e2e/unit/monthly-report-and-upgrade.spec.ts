// Pure checks for the Insights monthly report and dashboard plan upgrades (no browser, DB or Mollie).
import { test, expect } from '@playwright/test'
import {
  buildMonthlyReport,
  isReportableMonth,
  monthBounds,
  reportMonths,
} from '../../../lib/dashboard/reports/monthlyReport'
import { buildMonthlyReportSheet } from '../../../lib/dashboard/reports/monthlyReportSheet'
import { addOneMonth, isUpgrade, planUpgrade, readUpgradeMetadata } from '../../../lib/billing/upgrade'
import type { InsightBooking, InsightOrder } from '../../../lib/dashboard/insights/compute'

const booking = (over: Partial<InsightBooking>): InsightBooking => ({
  party_size: 2,
  slot_time: '2026-11-10T18:00:00Z',
  created_at: '2026-11-01T10:00:00Z',
  status: 'attended',
  source: 'widget',
  deposit_kept_cents: 0,
  ...over,
})

const order = (over: Partial<InsightOrder>): InsightOrder => ({
  order_type: 'qr',
  status: 'completed',
  created_at: '2026-11-10T19:00:00Z',
  table_id: null,
  total_cents: 4000,
  vat_cents: 330,
  spend_cents: 4000,
  items: [{ menu_item_id: 'a', name_snapshot: 'Bitterballen', quantity: 2, line_total_cents: 1600 }],
  ...over,
})

test.describe('report months', () => {
  test('month bounds handle leap years and 31-day months', () => {
    expect(monthBounds('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29', days: 29 })
    expect(monthBounds('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31', days: 31 })
  })
  test('24 months back from the running month, newest first', () => {
    const m = reportMonths('2026-12-07')
    expect(m).toHaveLength(24)
    expect(m[0]).toBe('2026-12')
    expect(m[1]).toBe('2026-11')
    expect(m[12]).toBe('2025-12')
    expect(m[23]).toBe('2025-01')
    expect(isReportableMonth('2026-12', '2026-12-07')).toBe(true)
    expect(isReportableMonth('2027-01', '2026-12-07')).toBe(false)
    expect(isReportableMonth('2024-12', '2026-12-07')).toBe(false)
    expect(isReportableMonth('2026-13', '2026-12-07')).toBe(false)
  })
})

test.describe('buildMonthlyReport', () => {
  const bookings = [
    booking({}),
    booking({ party_size: 4, status: 'no_show', slot_time: '2026-11-11T18:00:00Z' }),
    booking({ status: 'cancelled', slot_time: '2026-11-11T19:00:00Z' }),
  ]
  const orders = [order({}), order({ status: 'cancelled', spend_cents: 0 }), order({ order_type: 'takeaway', created_at: '2026-11-11T12:00:00Z' })]

  test('counts bookings, covers, cancellations and orders per day', () => {
    const r = buildMonthlyReport({ month: '2026-11', civilToday: '2026-12-07', bookings, orders, locale: 'nl', includeRevenue: false })
    expect(r.partial).toBe(false)
    expect(r.days).toHaveLength(30)
    expect(r.bookings.total).toBe(2)
    expect(r.bookings.covers).toBe(6)
    expect(r.bookings.cancelled).toBe(1)
    expect(r.bookings.noShows).toBe(1)
    expect(r.orders.total).toBe(2)
    expect(r.orders.takeaway).toBe(1)
    expect(r.revenue).toBeNull()
    const d10 = r.days.find((d) => d.date === '2026-11-10')!
    const d11 = r.days.find((d) => d.date === '2026-11-11')!
    expect(d10).toMatchObject({ bookings: 1, covers: 2, orders: 1, revenueCents: null })
    expect(d11).toMatchObject({ bookings: 1, covers: 4, cancelled: 1, noShows: 1, orders: 1 })
    expect(r.topDishes[0]).toMatchObject({ name: 'Bitterballen', quantity: 4 })
  })

  test('Premium adds revenue; the running month stops at today', () => {
    const r = buildMonthlyReport({ month: '2026-11', civilToday: '2026-11-15', bookings, orders, locale: 'nl', includeRevenue: true })
    expect(r.partial).toBe(true)
    expect(r.to).toBe('2026-11-15')
    expect(r.days).toHaveLength(15)
    expect(r.revenue?.ordersGrossCents).toBe(8000)
    expect(r.days.find((d) => d.date === '2026-11-10')!.revenueCents).toBe(4000)
  })

  test('Excel sheet has a header, one row per day and a totals row', () => {
    const r = buildMonthlyReport({ month: '2026-11', civilToday: '2026-12-07', bookings, orders, locale: 'nl', includeRevenue: true })
    const sheet = buildMonthlyReportSheet(r, 'nl', true)
    expect(sheet.columns.map((c) => c.header)).toContain('Reserveringen')
    expect(sheet.columns[0].kind).toBe('date')
    expect(sheet.rows).toHaveLength(30)
    expect(sheet.rows[0][0]).toBe('2026-11-01')
    expect(sheet.totals).toEqual(['Totaal', 2, 6, 1, 1, 2, 8000])
  })
})

test.describe('plan upgrades', () => {
  const row = (over: Partial<Parameters<typeof planUpgrade>[0] & object> = {}) => ({
    tier: 'starter' as const,
    status: 'active',
    cancelled_at: null,
    mollie_subscription_id: null,
    mollie_customer_id: null,
    ...over,
  })

  test('only upwards', () => {
    expect(isUpgrade('starter', 'plus')).toBe(true)
    expect(isUpgrade('plus', 'premium')).toBe(true)
    expect(isUpgrade('premium', 'plus')).toBe(false)
    expect(planUpgrade(row({ tier: 'premium' }), 'plus')).toEqual({ kind: 'refused', code: 'not_an_upgrade' })
  })
  test('no row or Starter goes to checkout; a running Mollie subscription switches', () => {
    expect(planUpgrade(null, 'plus')).toEqual({ kind: 'checkout' })
    expect(planUpgrade(row(), 'premium')).toEqual({ kind: 'checkout' })
    expect(
      planUpgrade(row({ tier: 'plus', status: 'trialing', mollie_subscription_id: 'sub_1', mollie_customer_id: 'cst_1' }), 'premium'),
    ).toEqual({ kind: 'switch' })
    // An ended (cancelled) plan counts as Starter again.
    expect(planUpgrade(row({ tier: 'plus', status: 'cancelled', mollie_subscription_id: 'sub_1', mollie_customer_id: 'cst_1' }), 'plus')).toEqual({ kind: 'checkout' })
  })
  test('refuses while cancelling or with a payment problem', () => {
    expect(planUpgrade(row({ tier: 'plus', cancelled_at: '2026-12-01T00:00:00Z', mollie_subscription_id: 's', mollie_customer_id: 'c' }), 'premium')).toEqual({ kind: 'refused', code: 'cancelled' })
    expect(planUpgrade(row({ tier: 'plus', status: 'past_due', mollie_subscription_id: 's', mollie_customer_id: 'c' }), 'premium')).toEqual({ kind: 'refused', code: 'payment_issue' })
  })
  test('first recurring charge is one calendar month later, clamped', () => {
    expect(addOneMonth('2026-12-07')).toBe('2027-01-07')
    expect(addOneMonth('2027-01-31')).toBe('2027-02-28')
    expect(addOneMonth('2028-01-30')).toBe('2028-02-29')
  })
  test('upgrade metadata is read strictly', () => {
    expect(readUpgradeMetadata({ dashboard_upgrade: true, tier: 'plus', monthly_cents: 4700, restaurant_id: 'r' })?.tier).toBe('plus')
    expect(readUpgradeMetadata({ dashboard_upgrade: true, tier: 'starter', monthly_cents: 0 })).toBeNull()
    expect(readUpgradeMetadata({ is_verification: true })).toBeNull()
    expect(readUpgradeMetadata(null)).toBeNull()
  })
})
