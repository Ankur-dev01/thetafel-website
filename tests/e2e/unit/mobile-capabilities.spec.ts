// Pure checks for GET /api/dashboard/me (capability map) and the app-facing deposit JSON.
import { test, expect } from '@playwright/test'
import { computeCapabilities } from '../../../lib/dashboard/mobile/capabilities'
import { buildDepositJson, depositLine } from '../../../lib/dashboard/mobile/depositJson'
import { PERMISSIONS, can } from '../../../lib/dashboard/permissions'

test.describe('computeCapabilities', () => {
  test('owner: everything, every row', () => {
    const c = computeCapabilities('owner', 'premium')
    expect(c.tabs).toEqual(['today', 'bookings', 'orders', 'tables', 'menu', 'settings'])
    expect(c.kitchen_mode).toBe(false)
    expect(c.settings_rows).toEqual([
      'account', 'business', 'hours', 'floor', 'booking', 'ordering', 'qr', 'share',
      'notifications', 'team', 'payments', 'billing', 'privacy', 'branding', 'guests', 'analytics',
    ])
    expect(Object.values(c.can).every(Boolean)).toBe(true)
    expect(c.locked_by_tier).toEqual([])
  })

  test('manager: no billing / payments / business rows, no billing or payments flags', () => {
    const c = computeCapabilities('manager', 'premium')
    expect(c.tabs).toEqual(['today', 'bookings', 'orders', 'tables', 'menu', 'settings'])
    for (const row of ['business', 'payments', 'billing'] as const) expect(c.settings_rows).not.toContain(row)
    expect(c.can.billing_manage).toBe(false)
    expect(c.can.payments_manage).toBe(false)
    expect(c.can.deposit_refund).toBe(true)
    expect(c.can.order_refund).toBe(true)
    expect(c.can.staff_manage).toBe(true)
  })

  test('service: front of house only, no refunds, no menu/settings editing', () => {
    const c = computeCapabilities('service', 'premium')
    expect(c.tabs).toEqual(['today', 'bookings', 'orders', 'tables', 'settings'])
    expect(c.settings_rows).toEqual(['account', 'guests'])
    expect(c.can.bookings_manage).toBe(true)
    expect(c.can.tabs_manage).toBe(true)
    expect(c.can.orders_accept).toBe(true)
    expect(c.can.orders_cancel).toBe(true)
    for (const k of ['deposit_refund', 'order_refund', 'menu_read', 'menu_edit', 'settings_edit', 'staff_manage', 'pause_restaurant', 'guests_edit'] as const) {
      expect(c.can[k], k).toBe(false)
    }
  })

  test('kitchen: orders + account only, kitchen mode on', () => {
    const c = computeCapabilities('kitchen', 'premium')
    expect(c.tabs).toEqual(['orders', 'settings'])
    expect(c.settings_rows).toEqual(['account'])
    expect(c.kitchen_mode).toBe(true)
    expect(c.can.orders_read).toBe(true)
    expect(c.can.orders_manage).toBe(true)
    // APP-12: kitchen advances orders but can't accept unpaid pending ones or cancel.
    expect(c.can.orders_accept).toBe(false)
    expect(c.can.orders_cancel).toBe(false)
    expect(Object.entries(c.can).filter(([, v]) => v).map(([k]) => k).sort()).toEqual(['orders_manage', 'orders_read'])
  })

  test('tier gates guests / insights and reports them in locked_by_tier', () => {
    const starter = computeCapabilities('manager', 'starter')
    expect(starter.can.guests_read).toBe(false)
    expect(starter.can.insights_read).toBe(false)
    expect(starter.locked_by_tier).toEqual(
      expect.arrayContaining(['guests_read', 'guests_edit', 'guests_vip', 'guests_export', 'insights_read', 'insights_revenue']),
    )
    // The row stays listed (upgrade note), only the flag is off.
    expect(starter.settings_rows).toContain('guests')
    expect(starter.settings_rows).toContain('analytics')

    const plus = computeCapabilities('manager', 'plus')
    expect(plus.can.guests_read && plus.can.guests_edit && plus.can.guests_export && plus.can.insights_read).toBe(true)
    expect(plus.can.insights_revenue).toBe(false)
    expect(plus.can.guests_vip).toBe(false)
    expect(plus.locked_by_tier.sort()).toEqual(['guests_vip', 'insights_revenue'])

    // A role that can never do it is NOT "locked by tier".
    expect(computeCapabilities('kitchen', 'starter').locked_by_tier).toEqual([])
  })

  test('every flag is derived from the permission map (no hand-written role table)', () => {
    // Flip-proof: for every role, the flag set equals what can() says.
    for (const role of ['owner', 'manager', 'service', 'kitchen'] as const) {
      const c = computeCapabilities(role, 'premium')
      expect(c.can.deposit_refund).toBe(can(role, 'booking.refund_deposit'))
      expect(c.can.order_refund).toBe(can(role, 'order.refund'))
      expect(c.can.billing_manage).toBe(can(role, 'settings.billing.change_tier'))
      expect(c.can.pause_restaurant).toBe(can(role, 'restaurant.pause'))
    }
    expect(Object.keys(PERMISSIONS).length).toBeGreaterThan(30)
  })
})

test.describe('buildDepositJson', () => {
  const base = { amountCents: 1500, currency: 'EUR', intentStatus: 'paid', bookingStatus: 'confirmed', cancelledBy: null, cancellationReason: null, attendedAt: null }

  test('no deposit → null', () => {
    expect(buildDepositJson({ ...base, amountCents: null })).toBeNull()
    expect(buildDepositJson({ ...base, amountCents: 0 })).toBeNull()
  })

  test('paid carries the locked deduct-from-the-bill copy (nl + en)', () => {
    const d = buildDepositJson(base)!
    expect(d.status).toBe('paid')
    expect(d.amount_cents).toBe(1500)
    expect(d.line).toEqual({
      nl: 'Aanbetaling €15,00 — verrekenen met de rekening',
      en: 'Deposit €15.00 — deduct from the bill',
    })
    expect(depositLine(2050, 'EUR').nl).toBe('Aanbetaling €20,50 — verrekenen met de rekening')
  })

  test('other states have no line', () => {
    expect(buildDepositJson({ ...base, intentStatus: 'pending' })!).toMatchObject({ status: 'pending', line: null })
    expect(buildDepositJson({ ...base, intentStatus: 'refunded', bookingStatus: 'cancelled', cancelledBy: 'restaurant' })!).toMatchObject({ status: 'refunded', line: null })
    expect(buildDepositJson({ ...base, bookingStatus: 'no_show' })!).toMatchObject({ status: 'kept', line: null })
    expect(buildDepositJson({ ...base, bookingStatus: 'cancelled', cancelledBy: 'restaurant' })!).toMatchObject({ status: 'refund_failed', line: null })
  })
})
