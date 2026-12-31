import { test, expect } from '@playwright/test'
import { guestMatchesSearch, latestContact } from '../../../lib/dashboard/guests/contact'

test.describe('latestContact', () => {
  const row = (created_at: string, guest_name: string | null, guest_phone: string | null) => ({ created_at, guest_name, guest_phone })

  test('uses the newest booking or order, whatever the row order', () => {
    const rows = [row('2026-12-02T10:00:00+00:00', 'New Name', '+31600000002'), row('2026-12-01T10:00:00+00:00', 'Old Name', '+31600000001')]
    expect(latestContact(rows)).toEqual({ name: 'New Name', phone: '+31600000002' })
    expect(latestContact([...rows].reverse())).toEqual({ name: 'New Name', phone: '+31600000002' })
  })

  test('keeps an older phone when the newest row has none (walk-in)', () => {
    const rows = [row('2026-12-02T10:00:00Z', 'Jan', null), row('2026-12-01T10:00:00Z', 'Jan de Vries', '+31600000001')]
    expect(latestContact(rows)).toEqual({ name: 'Jan', phone: '+31600000001' })
  })

  test('no details at all', () => {
    expect(latestContact([row('2026-12-01T10:00:00Z', null, null)])).toEqual({ name: '', phone: null })
  })
})

test.describe('guestMatchesSearch', () => {
  const g = { name: 'Sanne de Vries', email: 'Sanne@example.com', phone: '+31612345678' }

  for (const [q, hit] of [
    ['', true], ['  ', true], ['SANNE', true], ['de  vries', true], ['sanne@ex', true], ['612345', true],
    ['+31 6 12345678', true], ['12', true], ['99', false], ['bakker', false], ['100%', false],
  ] as const) {
    test(`"${q}" ${hit ? 'matches' : 'does not match'}`, () => expect(guestMatchesSearch(g, q)).toBe(hit))
  }

  test('a guest without e-mail and phone', () => {
    expect(guestMatchesSearch({ name: 'Jan', email: null, phone: null }, '612')).toBe(false)
  })
})
