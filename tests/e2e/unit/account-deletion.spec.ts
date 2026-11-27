// LAUNCH-4 U2: pure rules for owner self-service account deletion (lib/account/deletion.ts).
import { test, expect } from '@playwright/test'
import {
  canDeleteAccount,
  confirmationMatches,
  decideLoginDeletion,
  deletionBlockers,
  MOLLIE_CONNECTION_CLEARED,
  OWNER_PERSONAL_FIELDS_CLEARED,
} from '../../../lib/account/deletion'

test.describe('blocking conditions', () => {
  const NONE = { upcomingPaidDepositBookings: 0, openTabs: 0, paidOpenOrders: 0 }
  test('nothing open → not blocked', () => {
    expect(deletionBlockers(NONE)).toEqual([])
  })
  test('each condition blocks on its own', () => {
    expect(deletionBlockers({ ...NONE, upcomingPaidDepositBookings: 1 })).toEqual(['upcoming_paid_deposit'])
    expect(deletionBlockers({ ...NONE, openTabs: 2 })).toEqual(['open_tab'])
    expect(deletionBlockers({ ...NONE, paidOpenOrders: 1 })).toEqual(['paid_order_open'])
  })
  test('all three are reported together, so the owner sees everything to resolve', () => {
    expect(deletionBlockers({ upcomingPaidDepositBookings: 3, openTabs: 1, paidOpenOrders: 4 })).toEqual([
      'upcoming_paid_deposit',
      'open_tab',
      'paid_order_open',
    ])
  })
})

test.describe('owner-only', () => {
  test('only the owner may delete the account', () => {
    expect(canDeleteAccount('owner')).toBe(true)
    for (const role of ['manager', 'service', 'kitchen'] as const) {
      expect(canDeleteAccount(role), role).toBe(false)
    }
    expect(canDeleteAccount(null)).toBe(false)
    expect(canDeleteAccount(undefined)).toBe(false)
  })
})

test.describe('typed restaurant name', () => {
  test('matches ignoring case and surrounding / repeated spaces', () => {
    expect(confirmationMatches('  bistro   de  Tafel ', 'Bistro de Tafel')).toBe(true)
  })
  test('anything else does not match', () => {
    expect(confirmationMatches('Bistro', 'Bistro de Tafel')).toBe(false)
    expect(confirmationMatches('', 'Bistro de Tafel')).toBe(false)
    expect(confirmationMatches(undefined, 'Bistro de Tafel')).toBe(false)
    expect(confirmationMatches('x', '')).toBe(false) // a nameless restaurant can never be confirmed
    expect(confirmationMatches('', null)).toBe(false)
  })
})

test.describe('which login accounts are deleted', () => {
  test('owner and staff with no other restaurant are deleted', () => {
    expect(
      decideLoginDeletion([
        { userId: 'owner', otherRestaurantMemberships: 0, isPlatformAdmin: false },
        { userId: 'chef', otherRestaurantMemberships: 0, isPlatformAdmin: false },
      ]),
    ).toEqual([
      { userId: 'owner', delete: true, reason: 'deleted' },
      { userId: 'chef', delete: true, reason: 'deleted' },
    ])
  })
  test('a staff login that also works at another restaurant is KEPT', () => {
    expect(decideLoginDeletion([{ userId: 'waiter', otherRestaurantMemberships: 1, isPlatformAdmin: false }])).toEqual([
      { userId: 'waiter', delete: false, reason: 'other_restaurant' },
    ])
  })
  test('a platform admin login is never deleted by this flow', () => {
    expect(decideLoginDeletion([{ userId: 'admin', otherRestaurantMemberships: 0, isPlatformAdmin: true }])).toEqual([
      { userId: 'admin', delete: false, reason: 'platform_admin' },
    ])
  })
  test('a user listed twice (owner + staff row) is decided once', () => {
    expect(
      decideLoginDeletion([
        { userId: 'owner', otherRestaurantMemberships: 0, isPlatformAdmin: false },
        { userId: 'owner', otherRestaurantMemberships: 0, isPlatformAdmin: false },
      ]),
    ).toHaveLength(1)
  })
})

test('Mollie fields are cleared together and owner personal fields are cleared; business identity is not touched', () => {
  expect(MOLLIE_CONNECTION_CLEARED).toEqual({
    mollie_access_token: null,
    mollie_refresh_token: null,
    mollie_token_expires_at: null,
    mollie_organization_id: null,
    mollie_status: 'not_started',
  })
  expect(Object.keys(OWNER_PERSONAL_FIELDS_CLEARED).sort()).toEqual(['contact_phone', 'director_name'])
  for (const kept of ['contact_email', 'legal_name', 'display_name', 'kvk_number', 'btw_number']) {
    expect(Object.keys(OWNER_PERSONAL_FIELDS_CLEARED)).not.toContain(kept)
  }
})
