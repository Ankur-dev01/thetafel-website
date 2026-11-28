// LAUNCH-6: safe ?next= return path after sign-in (lib/auth/safeNext.ts).
import { test, expect } from '@playwright/test'
import { chooseSignInDestination, safeNextPath, NEXT_MAX_LENGTH } from '../../../lib/auth/safeNext'

test.describe('safeNextPath — accepted', () => {
  for (const p of [
    '/dashboard/settings/staff',
    '/en/dashboard/settings/account/delete',
    '/dashboard/bookings?date=2026-11-28',
    '/dashboard/settings/business#contact',
  ]) {
    test(`✓ ${p}`, () => {
      expect(safeNextPath(p)).toBe(p) // returned unchanged — locale prefix untouched
    })
  }
})

test.describe('safeNextPath — rejected', () => {
  const cases: Array<[string, unknown]> = [
    ['protocol-relative', '//evil.com'],
    ['absolute https', 'https://evil.com'],
    ['backslash trick', '/\\evil.com'],
    ['javascript scheme', 'javascript:alert(1)'],
    ['encoded protocol-relative', '%2F%2Fevil.com'],
    ['encoded after a slash', '/%2F%2Fevil.com'],
    ['double-encoded', '/%252F%252Fevil.com'],
    ['encoded backslash', '/%5Cevil.com'],
    ['scheme after slashes', '/javascript:alert(1)'],
    ['tab inside', '/\t/evil.com'],
    ['relative path', 'dashboard'],
    ['empty', ''],
    ['not a string', 42],
    ['null', null],
    ['API route', '/api/auth/me/destination'],
    ['build asset', '/_next/static/x.js'],
    ['broken encoding', '/%E0%A4%A'],
  ]
  for (const [name, value] of cases) {
    test(`✗ ${name}`, () => {
      expect(safeNextPath(value)).toBeNull()
    })
  }
  test(`✗ longer than ${NEXT_MAX_LENGTH} characters (600)`, () => {
    expect(safeNextPath('/' + 'a'.repeat(599))).toBeNull()
    expect(safeNextPath('/' + 'a'.repeat(NEXT_MAX_LENGTH - 1))).not.toBeNull() // exactly 512 is fine
  })
})

test.describe('chooseSignInDestination', () => {
  test('a default destination is replaced by a safe next', () => {
    expect(chooseSignInDestination({ destination: '/dashboard', isDefault: true, next: '/dashboard/settings/staff' })).toBe(
      '/dashboard/settings/staff',
    )
    expect(
      chooseSignInDestination({ destination: '/en/dashboard', isDefault: true, next: '/en/dashboard/settings/account/delete' }),
    ).toBe('/en/dashboard/settings/account/delete')
  })
  test('an unsafe or missing next keeps the default', () => {
    expect(chooseSignInDestination({ destination: '/dashboard', isDefault: true, next: 'https://example.com' })).toBe('/dashboard')
    expect(chooseSignInDestination({ destination: '/dashboard', isDefault: true, next: null })).toBe('/dashboard')
  })
  test('a must-go destination always wins (onboarding, suspended, deactivated, set password)', () => {
    for (const must of ['/onboarding/business', '/login?error=account_unavailable', '/en/login?deactivated=1', '/onboarding/set-password']) {
      expect(chooseSignInDestination({ destination: must, isDefault: false, next: '/dashboard/settings/staff' })).toBe(must)
    }
  })
})
