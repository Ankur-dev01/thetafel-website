// lib/push/receipts.ts
//
// Expo push RECEIPTS. A ticket only says "Expo accepted the message"; whether the device
// can still receive pushes (DeviceNotRegistered after an uninstall, for example) shows up
// in the receipt a few minutes later. We keep accepted tickets in a Redis sorted set
// (score = send time) and read their receipts from the booking-reminders cron, deleting
// tokens that come back DeviceNotRegistered. Redis is already used for rate limits, so
// this needs no new table. Everything here is best-effort and never throws.

import { Redis } from '@upstash/redis'
import { expoHeaders, EXPO_TIMEOUT_MS } from './send'

export const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts'
const KEY = 'push:tickets'
/** Receipts are not ready immediately; ask no sooner than this after sending. */
const MIN_AGE_MS = 2 * 60_000
/** Expo keeps receipts 24 h; after that the entry is dropped. */
const MAX_AGE_MS = 24 * 3_600_000
const BATCH = 300

export type TicketStore = {
  add(entries: { ticketId: string; token: string }[], now: number): Promise<void>
  /** Entries sent between `minAge` and `maxAge` ago (oldest first), at most `limit`. */
  due(now: number, limit: number): Promise<{ ticketId: string; token: string }[]>
  remove(entries: { ticketId: string; token: string }[]): Promise<void>
  /** Drop everything older than `maxAge`. */
  prune(now: number): Promise<void>
}

const SEP = '|'

function encode(e: { ticketId: string; token: string }): string {
  return `${e.ticketId}${SEP}${e.token}`
}
function decode(member: unknown): { ticketId: string; token: string } | null {
  if (typeof member !== 'string') return null
  const i = member.indexOf(SEP)
  if (i < 1) return null
  return { ticketId: member.slice(0, i), token: member.slice(i + 1) }
}

export function redisConfigured(): boolean {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN)
}

export function upstashTicketStore(): TicketStore | null {
  if (!redisConfigured()) return null
  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  })
  return {
    async add(entries, now) {
      if (entries.length === 0) return
      const [first, ...rest] = entries.map((e) => ({ score: now, member: encode(e) }))
      await redis.zadd(KEY, first, ...rest)
    },
    async due(now, limit) {
      const members = await redis.zrange<unknown[]>(KEY, 0, now - MIN_AGE_MS, { byScore: true, offset: 0, count: limit })
      return members.map(decode).filter((e): e is { ticketId: string; token: string } => e !== null)
    },
    async remove(entries) {
      if (entries.length === 0) return
      await redis.zrem(KEY, ...entries.map(encode))
    },
    async prune(now) {
      await redis.zremrangebyscore(KEY, 0, now - MAX_AGE_MS)
    },
  }
}

export async function recordTickets(entries: { ticketId: string; token: string }[], store: TicketStore | null = upstashTicketStore()): Promise<void> {
  if (!store) return
  await store.add(entries, Date.now())
}

type Receipt = { status: 'ok' } | { status: 'error'; message?: string; details?: { error?: string } }

export type ReceiptCounts = { checked: number; unregistered: number }

/**
 * Read receipts for tickets that are old enough, delete tokens that are dead. Called from
 * the booking-reminders cron. Entries whose receipt Expo does not have yet stay for the
 * next run; entries older than 24 h are pruned.
 */
export async function processPushReceipts(
  deps: {
    store?: TicketStore | null
    fetchImpl?: typeof fetch
    removeTokens: (tokens: string[]) => Promise<void>
    now?: number
  },
): Promise<ReceiptCounts> {
  const counts: ReceiptCounts = { checked: 0, unregistered: 0 }
  const store = deps.store === undefined ? upstashTicketStore() : deps.store
  if (!store) return counts
  const now = deps.now ?? Date.now()

  try {
    await store.prune(now)
    const due = await store.due(now, BATCH)
    if (due.length === 0) return counts

    const res = await (deps.fetchImpl ?? fetch)(EXPO_RECEIPTS_URL, {
      method: 'POST',
      headers: expoHeaders(),
      body: JSON.stringify({ ids: due.map((d) => d.ticketId) }),
      signal: AbortSignal.timeout(EXPO_TIMEOUT_MS),
    })
    if (!res.ok) {
      console.error('[push] expo receipts failed', { status: res.status })
      return counts
    }
    const json = (await res.json()) as { data?: Record<string, Receipt> }
    const receipts = json?.data ?? {}

    const finished = due.filter((d) => receipts[d.ticketId] !== undefined)
    const dead = finished
      .filter((d) => {
        const r = receipts[d.ticketId]
        return r.status === 'error' && r.details?.error === 'DeviceNotRegistered'
      })
      .map((d) => d.token)

    if (dead.length > 0) await deps.removeTokens([...new Set(dead)])
    await store.remove(finished)
    counts.checked = finished.length
    counts.unregistered = dead.length
  } catch (err) {
    console.error('[push] receipts run failed', { error: err instanceof Error ? err.message : String(err) })
  }
  return counts
}
