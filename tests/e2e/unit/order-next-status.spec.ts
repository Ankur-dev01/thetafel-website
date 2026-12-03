// Pure-function checks for the shared order advance map (APP-9). No browser, no DB.
import { test, expect } from '@playwright/test'
import { awaitsTabClose, nextOrderStatus } from '../../../lib/orders/nextStatus'

const OFF_TAB = { onOpenTab: false } as const
const ON_TAB = { onOpenTab: true } as const

test.describe('nextOrderStatus', () => {
  test('kitchen steps are the same for every order type', () => {
    for (const orderType of ['qr', 'takeaway'] as const) {
      for (const tab of [OFF_TAB, ON_TAB]) {
        const ctx = { orderType, ...tab }
        expect(nextOrderStatus('pending', ctx)).toBe('confirmed')
        expect(nextOrderStatus('confirmed', ctx)).toBe('preparing')
        expect(nextOrderStatus('preparing', ctx)).toBe('ready')
      }
    }
  })

  test('ready: takeaway is picked up (completed), qr is served', () => {
    expect(nextOrderStatus('ready', { orderType: 'takeaway', ...OFF_TAB })).toBe('completed')
    expect(nextOrderStatus('ready', { orderType: 'qr', ...OFF_TAB })).toBe('served')
    expect(nextOrderStatus('ready', { orderType: 'qr', ...ON_TAB })).toBe('served')
  })

  test('served on an open tab has no per-order step (closing the tab completes it)', () => {
    expect(nextOrderStatus('served', { orderType: 'qr', ...ON_TAB })).toBeNull()
    expect(awaitsTabClose('served', { orderType: 'qr', ...ON_TAB })).toBe(true)
  })

  test('served without an open tab (paid up front, or tab already closed) completes', () => {
    expect(nextOrderStatus('served', { orderType: 'qr', ...OFF_TAB })).toBe('completed')
    expect(awaitsTabClose('served', { orderType: 'qr', ...OFF_TAB })).toBe(false)
  })

  test('terminal statuses have no next step and never await a tab', () => {
    for (const status of ['completed', 'cancelled', 'refunded'] as const) {
      expect(nextOrderStatus(status, { orderType: 'qr', ...ON_TAB })).toBeNull()
      expect(awaitsTabClose(status, { orderType: 'qr', ...ON_TAB })).toBe(false)
    }
  })

  test('only a served order awaits its tab', () => {
    for (const status of ['pending', 'confirmed', 'preparing', 'ready'] as const) {
      expect(awaitsTabClose(status, { orderType: 'qr', ...ON_TAB })).toBe(false)
    }
  })
})
