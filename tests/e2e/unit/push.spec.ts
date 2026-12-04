// LAUNCH-2 U2: push sender, receipts, message builders and recipient rules.
// The Expo HTTP API is stubbed (injected fetch); the database is the in-memory fake.
import { test, expect } from '@playwright/test'
import {
  EXPO_BATCH_SIZE,
  EXPO_PUSH_URL,
  EXPO_TOKEN_RE,
  sendPush,
  type PushMessage,
} from '../../../lib/push/send'
import { processPushReceipts, type TicketStore } from '../../../lib/push/receipts'
import {
  buildBookingPush,
  buildOrderPush,
  formatSlotForPush,
  notifyNewBooking,
  notifyNewOrder,
  recipientsFor,
} from '../../../lib/push/notify'
import { fakeAdmin, type Db } from '../fixtures/fake-admin'

const tok = (n: number | string) => `ExponentPushToken[tok${n}]`
const msg = (to: string): PushMessage => ({ to, title: 't', body: 'b', data: { type: 'order', id: 'o1' } })

type Call = { url: string; headers: Record<string, string>; body: PushMessage[]; signal: AbortSignal | undefined }

/** Expo stand-in: answers every message with an ok ticket unless `reply` says otherwise. */
function expoStub(reply?: (m: PushMessage, i: number) => unknown) {
  const calls: Call[] = []
  const fetchImpl = (async (url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as PushMessage[]
    calls.push({ url: String(url), headers: init?.headers as Record<string, string>, body, signal: init?.signal ?? undefined })
    const data = body.map((m, i) => (reply ? reply(m, i) : { status: 'ok', id: `tk-${m.to}` }))
    return new Response(JSON.stringify({ data }), { status: 200 })
  }) as typeof fetch
  return { calls, fetchImpl }
}

test.describe('token format', () => {
  test('accepts both Expo prefixes, rejects the rest', () => {
    for (const ok of ['ExponentPushToken[abc-DEF_123]', 'ExpoPushToken[xyz]']) expect(EXPO_TOKEN_RE.test(ok), ok).toBe(true)
    for (const bad of ['', 'abc', 'ExponentPushToken[]', 'ExponentPushToken[a b]', 'FCM:abc', 'ExponentPushToken[abc]x']) {
      expect(EXPO_TOKEN_RE.test(bad), bad).toBe(false)
    }
  })
})

test.describe('sendPush', () => {
  test('batches of 100, each request with a 5 s timeout and the Expo headers', async () => {
    const { calls, fetchImpl } = expoStub()
    const res = await sendPush(Array.from({ length: 250 }, (_, i) => msg(tok(i))), { fetchImpl })
    expect(EXPO_BATCH_SIZE).toBe(100)
    expect(calls.map((c) => c.body.length)).toEqual([100, 100, 50])
    expect(calls.every((c) => c.url === EXPO_PUSH_URL)).toBe(true)
    expect(calls.every((c) => c.headers['Content-Type'] === 'application/json')).toBe(true)
    expect(calls.every((c) => c.signal instanceof AbortSignal)).toBe(true)
    expect(res).toEqual({ sent: 250, failed: 0, removed: 0 })
  })

  test('EXPO_ACCESS_TOKEN is sent as a Bearer token when set, omitted when not', async () => {
    const prev = process.env.EXPO_ACCESS_TOKEN
    try {
      delete process.env.EXPO_ACCESS_TOKEN
      const a = expoStub()
      await sendPush([msg(tok(1))], { fetchImpl: a.fetchImpl })
      expect(a.calls[0].headers.Authorization).toBeUndefined()

      process.env.EXPO_ACCESS_TOKEN = 'secret-123'
      const b = expoStub()
      await sendPush([msg(tok(1))], { fetchImpl: b.fetchImpl })
      expect(b.calls[0].headers.Authorization).toBe('Bearer secret-123')
    } finally {
      if (prev === undefined) delete process.env.EXPO_ACCESS_TOKEN
      else process.env.EXPO_ACCESS_TOKEN = prev
    }
  })

  test('invalid tokens are dropped before sending', async () => {
    const { calls, fetchImpl } = expoStub()
    const res = await sendPush([msg('not-a-token'), msg(tok(1))], { fetchImpl })
    expect(calls[0].body.map((m) => m.to)).toEqual([tok(1)])
    expect(res).toEqual({ sent: 1, failed: 1, removed: 0 })
  })

  test('a DeviceNotRegistered ticket deletes that token; ok tickets go to the receipt store', async () => {
    const { fetchImpl } = expoStub((m) =>
      m.to === tok('dead')
        ? { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } }
        : m.to === tok('other')
          ? { status: 'error', message: 'rate', details: { error: 'MessageRateExceeded' } }
          : { status: 'ok', id: `tk-${m.to}` },
    )
    const removed: string[][] = []
    const recorded: { ticketId: string; token: string }[][] = []
    const res = await sendPush([msg(tok('a')), msg(tok('dead')), msg(tok('other'))], {
      fetchImpl,
      removeTokens: async (t) => void removed.push(t),
      recordTickets: async (e) => void recorded.push(e),
    })
    expect(removed).toEqual([[tok('dead')]])
    expect(recorded).toEqual([[{ ticketId: `tk-${tok('a')}`, token: tok('a') }]])
    expect(res).toEqual({ sent: 1, failed: 2, removed: 1 })
  })

  test('NEVER throws: network error, timeout, HTTP 500 and garbage JSON all resolve', async () => {
    const boom = (async () => {
      throw new Error('ECONNRESET')
    }) as unknown as typeof fetch
    const timeout = (async () => {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    }) as unknown as typeof fetch
    const http500 = (async () => new Response('nope', { status: 500 })) as unknown as typeof fetch
    const garbage = (async () => new Response('<html>', { status: 200 })) as unknown as typeof fetch
    for (const fetchImpl of [boom, timeout, http500, garbage]) {
      const res = await sendPush([msg(tok(1)), msg(tok(2))], { fetchImpl })
      expect(res).toMatchObject({ sent: 0, failed: 2 })
    }
  })

  test('one failing batch does not stop the next', async () => {
    let n = 0
    const fetchImpl = (async (_u: unknown, init?: RequestInit) => {
      n += 1
      if (n === 1) throw new Error('first batch fails')
      const body = JSON.parse(String(init?.body)) as PushMessage[]
      return new Response(JSON.stringify({ data: body.map((m) => ({ status: 'ok', id: `tk-${m.to}` })) }), { status: 200 })
    }) as typeof fetch
    const res = await sendPush(Array.from({ length: 150 }, (_, i) => msg(tok(i))), { fetchImpl })
    expect(res).toEqual({ sent: 50, failed: 100, removed: 0 })
  })

  test('a throwing cleanup / store callback does not break the send', async () => {
    const { fetchImpl } = expoStub((m) => (m.to === tok('dead') ? { status: 'error', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: 'x' }))
    const res = await sendPush([msg(tok('a')), msg(tok('dead'))], {
      fetchImpl,
      removeTokens: async () => {
        throw new Error('db down')
      },
      recordTickets: async () => {
        throw new Error('redis down')
      },
    })
    expect(res.sent).toBe(1)
  })
})

function memoryStore(initial: { ticketId: string; token: string; at: number }[] = []): TicketStore & { rows: typeof initial } {
  const rows = [...initial]
  return {
    rows,
    async add(entries, now) {
      for (const e of entries) rows.push({ ...e, at: now })
    },
    async due(now, limit) {
      return rows.filter((r) => r.at <= now - 120_000).slice(0, limit).map(({ ticketId, token }) => ({ ticketId, token }))
    },
    async remove(entries) {
      for (const e of entries) {
        const i = rows.findIndex((r) => r.ticketId === e.ticketId)
        if (i >= 0) rows.splice(i, 1)
      }
    },
    async prune(now) {
      for (let i = rows.length - 1; i >= 0; i--) if (rows[i].at < now - 24 * 3_600_000) rows.splice(i, 1)
    },
  }
}

test.describe('processPushReceipts', () => {
  const now = 1_000_000_000_000
  test('deletes tokens whose receipt says DeviceNotRegistered; keeps tickets without a receipt yet', async () => {
    const store = memoryStore([
      { ticketId: 't-ok', token: tok('ok'), at: now - 600_000 },
      { ticketId: 't-dead', token: tok('dead'), at: now - 600_000 },
      { ticketId: 't-pending', token: tok('pending'), at: now - 600_000 },
      { ticketId: 't-fresh', token: tok('fresh'), at: now - 10_000 },
    ])
    let asked: string[] = []
    const fetchImpl = (async (_u: unknown, init?: RequestInit) => {
      asked = (JSON.parse(String(init?.body)) as { ids: string[] }).ids
      return new Response(
        JSON.stringify({ data: { 't-ok': { status: 'ok' }, 't-dead': { status: 'error', details: { error: 'DeviceNotRegistered' } } } }),
        { status: 200 },
      )
    }) as typeof fetch
    const removed: string[][] = []
    const counts = await processPushReceipts({ store, fetchImpl, now, removeTokens: async (t) => void removed.push(t) })
    expect(asked.sort()).toEqual(['t-dead', 't-ok', 't-pending'])
    expect(removed).toEqual([[tok('dead')]])
    expect(counts).toEqual({ checked: 2, unregistered: 1 })
    expect(store.rows.map((r) => r.ticketId).sort()).toEqual(['t-fresh', 't-pending'])
  })

  test('entries older than 24 h are pruned; no store or HTTP failure never throws', async () => {
    const store = memoryStore([{ ticketId: 'old', token: tok('old'), at: now - 25 * 3_600_000 }])
    const http500 = (async () => new Response('x', { status: 500 })) as unknown as typeof fetch
    expect(await processPushReceipts({ store, fetchImpl: http500, now, removeTokens: async () => {} })).toEqual({ checked: 0, unregistered: 0 })
    expect(store.rows).toEqual([])
    expect(await processPushReceipts({ store: null, now, removeTokens: async () => {} })).toEqual({ checked: 0, unregistered: 0 })
  })
})

test.describe('message builders', () => {
  test('order push: nl and en, table or takeaway, item count, data + channel + priority', () => {
    const qr = buildOrderPush({ lang: 'nl', orderId: 'o1', orderRef: 'QR-AB12', orderType: 'qr', tableLabel: '7', itemCount: 3 })
    expect(qr).toEqual({
      title: 'Nieuwe bestelling',
      body: 'QR-AB12 · Tafel 7 · 3 items',
      data: { type: 'order', id: 'o1' },
      sound: 'new_order.wav',
      channelId: 'orders_alert_v1',
      priority: 'high',
    })
    const take = buildOrderPush({ lang: 'nl', orderId: 'o2', orderRef: 'PU-9', orderType: 'takeaway', tableLabel: null, itemCount: 1 })
    expect(take.body).toBe('PU-9 · Afhalen · 1 item')
    const en = buildOrderPush({ lang: 'en', orderId: 'o3', orderRef: 'PU-9', orderType: 'takeaway', tableLabel: null, itemCount: 2 })
    expect(en.title).toBe('New order')
    expect(en.body).toBe('PU-9 · Takeaway · 2 items')
    expect(buildOrderPush({ lang: 'en', orderId: 'o', orderRef: 'QR-1', orderType: 'qr', tableLabel: '4', itemCount: 2 }).body).toBe('QR-1 · Table 4 · 2 items')
  })

  test('booking push: date, time, party size, and no name anywhere', () => {
    // 2026-10-10 17:00 UTC = 19:00 in Amsterdam (CEST)
    const nl = buildBookingPush({ lang: 'nl', bookingId: 'b1', slotIso: '2026-10-10T17:00:00Z', partySize: 4 })
    expect(nl.title).toBe('Nieuwe reservering')
    expect(nl.body).toMatch(/^za 10 okt · 19:00 · 4 personen$/)
    expect(nl.data).toEqual({ type: 'booking', id: 'b1' })
    const en = buildBookingPush({ lang: 'en', bookingId: 'b1', slotIso: '2026-10-10T17:00:00Z', partySize: 1 })
    expect(en.title).toBe('New booking')
    expect(en.body).toMatch(/^Sat 10 Oct · 19:00 · 1 guest$/)
    expect(JSON.stringify([nl, en])).not.toMatch(/name|naam|@/i)
    expect(formatSlotForPush('2026-01-15T11:30:00Z', 'nl')).toBe('do 15 jan · 12:30')
  })
})

// ── recipients + triggers ───────────────────────────────────────────────────

const RID = 'rest-1'
function world(over: Partial<Record<string, unknown>> = {}): Db {
  return {
    restaurants: [{ id: RID, notify_restaurant_new_booking: true, ...over }],
    restaurant_staff: [
      { restaurant_id: RID, user_id: 'u-owner', role: 'owner', language: 'nl', deactivated_at: null },
      { restaurant_id: RID, user_id: 'u-manager', role: 'manager', language: 'en', deactivated_at: null },
      { restaurant_id: RID, user_id: 'u-service', role: 'service', language: null, deactivated_at: null },
      { restaurant_id: RID, user_id: 'u-kitchen', role: 'kitchen', language: 'nl', deactivated_at: null },
      { restaurant_id: RID, user_id: 'u-gone', role: 'service', language: 'nl', deactivated_at: '2026-01-01T00:00:00Z' },
    ],
    staff_push_tokens: [
      { restaurant_id: RID, user_id: 'u-owner', expo_token: tok('owner') },
      { restaurant_id: RID, user_id: 'u-manager', expo_token: tok('manager') },
      { restaurant_id: RID, user_id: 'u-service', expo_token: tok('service') },
      { restaurant_id: RID, user_id: 'u-kitchen', expo_token: tok('kitchen') },
      { restaurant_id: RID, user_id: 'u-gone', expo_token: tok('gone') },
      { restaurant_id: 'other-restaurant', user_id: 'u-owner', expo_token: tok('elsewhere') },
    ],
    orders: [{ id: 'o1', restaurant_id: RID, order_ref: 'QR-AB12', order_type: 'qr', table_id: 't1' }],
    restaurant_tables: [{ id: 't1', label: '7' }],
    order_items: [
      { order_id: 'o1', quantity: 2 },
      { order_id: 'o1', quantity: 1 },
    ],
  }
}

test.describe('recipients', () => {
  test('orders: every active role incl. kitchen; deactivated and other-restaurant tokens excluded', async () => {
    const r = await recipientsFor(fakeAdmin(world()), RID, 'order.read')
    expect(r.map((x) => x.token).sort()).toEqual([tok('kitchen'), tok('manager'), tok('owner'), tok('service')].sort())
  })
  test('bookings: kitchen is excluded', async () => {
    const r = await recipientsFor(fakeAdmin(world()), RID, 'booking.read')
    expect(r.map((x) => x.token).sort()).toEqual([tok('manager'), tok('owner'), tok('service')].sort())
  })
  test('each recipient gets their own language, nl by default', async () => {
    const r = await recipientsFor(fakeAdmin(world()), RID, 'order.read')
    const lang = Object.fromEntries(r.map((x) => [x.token, x.lang]))
    expect(lang[tok('manager')]).toBe('en')
    expect(lang[tok('owner')]).toBe('nl')
    expect(lang[tok('service')]).toBe('nl') // language null → nl
  })
})

test.describe('triggers', () => {
  test('new order → one push per recipient, in their language, counting item quantities', async () => {
    const sent: PushMessage[][] = []
    await notifyNewOrder(fakeAdmin(world()), 'o1', async (m) => {
      sent.push(m)
      return { sent: m.length, failed: 0, removed: 0 }
    })
    expect(sent).toHaveLength(1)
    const byToken = Object.fromEntries(sent[0].map((m) => [m.to, m]))
    expect(Object.keys(byToken)).toHaveLength(4)
    expect(byToken[tok('owner')]).toMatchObject({ title: 'Nieuwe bestelling', body: 'QR-AB12 · Tafel 7 · 3 items', data: { type: 'order', id: 'o1' }, channelId: 'orders_alert_v1' })
    expect(byToken[tok('manager')]).toMatchObject({ title: 'New order', body: 'QR-AB12 · Table 7 · 3 items' })
  })

  test('new booking → owner/manager/service only, no name, toggle respected', async () => {
    const sent: PushMessage[][] = []
    const send = async (m: PushMessage[]) => {
      sent.push(m)
      return { sent: m.length, failed: 0, removed: 0 }
    }
    const args = { restaurantId: RID, bookingId: 'b1', slotIso: '2026-10-10T17:00:00Z', partySize: 4 }
    await notifyNewBooking(fakeAdmin(world()), args, send)
    expect(sent[0].map((m) => m.to).sort()).toEqual([tok('manager'), tok('owner'), tok('service')].sort())
    expect(sent[0].every((m) => m.data.type === 'booking' && m.data.id === 'b1')).toBe(true)

    sent.length = 0
    const off = await notifyNewBooking(fakeAdmin(world({ notify_restaurant_new_booking: false })), args, send)
    expect(off).toBeNull()
    expect(sent).toEqual([])
  })

  test('nobody registered → nothing is sent', async () => {
    const db = world()
    db.staff_push_tokens = []
    let called = false
    const res = await notifyNewOrder(fakeAdmin(db), 'o1', async () => {
      called = true
      return { sent: 0, failed: 0, removed: 0 }
    })
    expect(res).toBeNull()
    expect(called).toBe(false)
  })

  test('a sender that throws surfaces to the caller (server.ts wrapper is what swallows it)', async () => {
    await expect(
      notifyNewOrder(fakeAdmin(world()), 'o1', async () => {
        throw new Error('sender exploded')
      }),
    ).rejects.toThrow('sender exploded')
  })
})
