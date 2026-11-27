// LAUNCH-4 U1: the single "can this restaurant take online payments?" rule (lib/payments/onlinePayments.ts).
import { test, expect } from '@playwright/test'
import {
  canTakeOnlinePayments,
  onlinePaymentMisconfigured,
  onlinePaymentSwitchedOn,
} from '../../../lib/payments/onlinePayments'

const CONNECTED = { mollie_status: 'verified', mollie_access_token: 'access_x', mollie_organization_id: 'org_x' }

test.describe('canTakeOnlinePayments', () => {
  test('all three present and verified → true', () => {
    expect(canTakeOnlinePayments(CONNECTED)).toBe(true)
  })
  test('access token missing → false (OTS: "verified" with no token)', () => {
    expect(canTakeOnlinePayments({ ...CONNECTED, mollie_access_token: null })).toBe(false)
    expect(canTakeOnlinePayments({ ...CONNECTED, mollie_access_token: '' })).toBe(false)
  })
  test('organisation id missing → false', () => {
    expect(canTakeOnlinePayments({ ...CONNECTED, mollie_organization_id: null })).toBe(false)
  })
  test('status not verified → false', () => {
    for (const s of ['not_started', 'pending', 'needs_action', 'rejected', null]) {
      expect(canTakeOnlinePayments({ ...CONNECTED, mollie_status: s }), String(s)).toBe(false)
    }
  })
  test('no row → false', () => {
    expect(canTakeOnlinePayments(null)).toBe(false)
    expect(canTakeOnlinePayments(undefined)).toBe(false)
  })
})

test.describe('dashboard alert: online payment switched on but cannot work', () => {
  const NOT_CONNECTED = { mollie_status: 'not_started', mollie_access_token: null, mollie_organization_id: null }
  test('takeaway on (always paid online), not connected → alert', () => {
    expect(onlinePaymentMisconfigured({ ...NOT_CONNECTED, service_takeaway_enabled: true })).toBe(true)
  })
  test('QR pay-now only counts when QR itself is on', () => {
    expect(onlinePaymentSwitchedOn({ service_qr_enabled: true, qr_pay_now_enabled: true })).toBe(true)
    expect(onlinePaymentSwitchedOn({ service_qr_enabled: false, qr_pay_now_enabled: true })).toBe(false)
    expect(onlinePaymentSwitchedOn({ service_qr_enabled: true, qr_pay_now_enabled: false })).toBe(false)
  })
  test('deposits on, not connected → alert', () => {
    expect(onlinePaymentMisconfigured({ ...NOT_CONNECTED, noshow_prepaid_enabled: true })).toBe(true)
  })
  test('nothing online switched on → no alert, even when not connected', () => {
    expect(onlinePaymentMisconfigured({ ...NOT_CONNECTED, service_qr_enabled: true, qr_pay_now_enabled: false })).toBe(false)
  })
  test('connected → no alert', () => {
    expect(onlinePaymentMisconfigured({ ...CONNECTED, service_takeaway_enabled: true, noshow_prepaid_enabled: true })).toBe(false)
  })
})
