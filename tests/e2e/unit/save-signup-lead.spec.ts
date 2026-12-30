// The website sign-up list must never block a sign-up (lib/auth/saveSignupLead.ts).
import { test, expect } from '@playwright/test'
import { saveSignupLead, type SignupLead, type SignupLeadClient } from '../../../lib/auth/saveSignupLead'

const LEAD: SignupLead = {
  naam: 'Test Eigenaar',
  email: ' Owner@Restaurant.NL ',
  telefoon: '',
  restaurant: 'Test Restaurant',
  stad: 'Utrecht',
  bron: 'website',
  locale: 'nl',
}

function fakeClient(insert: (row: SignupLead) => Promise<{ error: { code?: string } | null }>): SignupLeadClient {
  return { from: () => ({ insert }) }
}

test('saves the lead with a normalised e-mail address', async () => {
  const rows: SignupLead[] = []
  const client = fakeClient(async (row) => {
    rows.push(row)
    return { error: null }
  })
  expect(await saveSignupLead(client, LEAD)).toEqual({ ok: true })
  expect(rows).toEqual([{ ...LEAD, email: 'owner@restaurant.nl' }])
})

test('a database error is reported, not thrown', async () => {
  expect(await saveSignupLead(fakeClient(async () => ({ error: { code: 'PGRST205' } })), LEAD)).toEqual({ ok: false, code: 'PGRST205' })
  expect(await saveSignupLead(fakeClient(async () => ({ error: { code: '' } })), LEAD)).toEqual({ ok: false, code: 'insert_error' })
})

test('an unreachable database is reported, not thrown', async () => {
  const client = fakeClient(async () => {
    throw new TypeError('fetch failed')
  })
  expect(await saveSignupLead(client, LEAD)).toEqual({ ok: false, code: 'insert_threw' })
})
