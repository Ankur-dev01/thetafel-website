// LAUNCH-3 U2: the signup duplicate check is an exact RPC lookup with no page limit (lib/auth/authUserExists.ts).
import { test, expect } from '@playwright/test'
import { authUserExists, normaliseSignupEmail, type AuthUserExistsRpc } from '../../../lib/auth/authUserExists'

// Fake client: "auth.users" holds 120 accounts, so the old first-page (50 users) scan would have missed most.
function fakeClient(emails: string[], opts: { error?: { code?: string }; data?: unknown } = {}) {
  const calls: Array<{ fn: string; args: { p_email: string } }> = []
  const client: AuthUserExistsRpc = {
    rpc: async (fn, args) => {
      calls.push({ fn, args })
      if (opts.error) return { data: null, error: opts.error }
      if ('data' in opts) return { data: opts.data, error: null }
      return { data: emails.some((e) => e.toLowerCase() === args.p_email.toLowerCase()), error: null }
    },
  }
  return { client, calls }
}

const MANY = Array.from({ length: 120 }, (_, i) => `owner${i}@restaurant${i}.nl`)

test('finds an account far beyond the first 50 users', async () => {
  const { client } = fakeClient(MANY)
  expect(await authUserExists(client, 'owner119@restaurant119.nl')).toEqual({ ok: true, exists: true })
})

test('unknown email is not a duplicate', async () => {
  const { client } = fakeClient(MANY)
  expect(await authUserExists(client, 'new@restaurant.nl')).toEqual({ ok: true, exists: false })
})

test('the lookup is case- and whitespace-insensitive and sends the normalised email', async () => {
  const { client, calls } = fakeClient(MANY)
  expect(await authUserExists(client, '  Owner77@Restaurant77.NL ')).toEqual({ ok: true, exists: true })
  expect(calls).toEqual([{ fn: 'auth_user_exists', args: { p_email: 'owner77@restaurant77.nl' } }])
  expect(normaliseSignupEmail(' A@B.NL ')).toBe('a@b.nl')
})

test('an RPC error or odd response is reported, never treated as "exists"', async () => {
  expect(await authUserExists(fakeClient([], { error: { code: 'PGRST202' } }).client, 'a@b.nl')).toEqual({ ok: false, code: 'PGRST202' })
  expect(await authUserExists(fakeClient([], { error: {} }).client, 'a@b.nl')).toEqual({ ok: false, code: 'rpc_error' })
  expect(await authUserExists(fakeClient([], { data: null }).client, 'a@b.nl')).toEqual({ ok: false, code: 'unexpected_response' })
})
