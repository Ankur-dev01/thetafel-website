// lib/push/e2eStub.ts
//
// Test-only stand-in for the Expo HTTP API, so the Playwright suites can exercise the push
// triggers without ever calling Expo. Same gate as the Mollie stub (lib/mollie/e2eStub.ts):
// active ONLY when E2E_MOLLIE_STUB === '1' AND VERCEL_ENV !== 'production' AND
// NODE_ENV !== 'production', and even then only for tokens no real device can have:
//   ExponentPushToken[e2e-...]
//     contains "unregistered" → ticket error DeviceNotRegistered (token gets deleted)
//     contains "throw"        → the request itself fails (tests that push never breaks an order)
//     anything else           → ticket ok
// Every message that "would have been sent" is written to dashboard_audit_logs as
// `push.e2e_stub` (title/body/data only, no token) so a spec can assert on it.
//
// Fail closed: importing this module with the flag set in production throws.

import type { SupabaseClient } from '@supabase/supabase-js'

if (process.env.E2E_MOLLIE_STUB === '1' && process.env.VERCEL_ENV === 'production') {
  throw new Error('E2E_MOLLIE_STUB=1 is set while VERCEL_ENV=production. The push test stub must never run in production.')
}

export const E2E_PUSH_TOKEN_PREFIX = 'ExponentPushToken[e2e-'

export function pushStubEnabled(): boolean {
  return (
    process.env.E2E_MOLLIE_STUB === '1' &&
    process.env.VERCEL_ENV !== 'production' &&
    process.env.NODE_ENV !== 'production'
  )
}

type StubMessage = { to: string; title: string; body: string; data: Record<string, unknown>; channelId?: string }

/** A fetch replacement that answers like Expo for e2e tokens. Returns undefined when the stub is off. */
export function e2ePushFetch(admin: SupabaseClient, restaurantId: string | null): typeof fetch | undefined {
  if (!pushStubEnabled()) return undefined
  return (async (_url: unknown, init?: RequestInit) => {
    const messages = JSON.parse(String(init?.body ?? '[]')) as StubMessage[]
    if (messages.some((m) => m.to.includes('throw'))) throw new Error('e2e push stub: simulated network failure')
    const tickets = []
    for (const m of messages) {
      if (m.to.includes('unregistered')) {
        tickets.push({ status: 'error', message: 'not registered', details: { error: 'DeviceNotRegistered' } })
        continue
      }
      tickets.push({ status: 'ok', id: `e2e-ticket-${Math.random().toString(36).slice(2)}` })
      if (restaurantId) {
        await admin.from('dashboard_audit_logs').insert({
          restaurant_id: restaurantId,
          staff_id: null,
          event_type: 'push.e2e_stub',
          event_data: { title: m.title, body: m.body, data: m.data, channelId: m.channelId ?? null, token_tail: m.to.slice(-8) },
        })
      }
    }
    return new Response(JSON.stringify({ data: tickets }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
}
