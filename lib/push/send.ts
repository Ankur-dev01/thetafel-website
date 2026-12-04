// lib/push/send.ts
//
// Server-side sender for the Expo Push API (https://docs.expo.dev/push-notifications/sending-notifications/).
//
// Contract: sendPush NEVER throws. A push is a convenience on top of an order or
// booking that already exists; no failure here (network, Expo outage, bad token,
// timeout) may ever affect it. Every chunk is wrapped on its own.
//
// - Batches of 100 messages (Expo's limit), 5 s timeout per request.
// - Optional EXPO_ACCESS_TOKEN env var is sent as a Bearer token (needed only if the
//   Expo project has "enhanced push security" on).
// - A ticket error DeviceNotRegistered deletes that token right away. Tickets that came
//   back "ok" are handed to the receipt store; lib/push/receipts.ts reads their receipts
//   later (Expo has them a few minutes after sending) and deletes tokens that turn out to
//   be DeviceNotRegistered then.
//
// No 'server-only' import on purpose: the module is pure I/O through injected deps, so the
// unit specs can run it with a stubbed fetch.

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'
export const EXPO_BATCH_SIZE = 100
export const EXPO_TIMEOUT_MS = 5000

export type PushMessage = {
  /** Expo push token: ExponentPushToken[...] or ExpoPushToken[...]. */
  to: string
  title: string
  body: string
  /** Tap payload for the app, e.g. { type: 'order', id }. */
  data: Record<string, unknown>
  /** 'default' = OS sound; a bundled file name (e.g. 'new_order.wav') = the app's custom sound. */
  sound?: string | null
  /** Android notification channel. */
  channelId?: string
  priority?: 'default' | 'normal' | 'high'
}

type ExpoTicket =
  | { status: 'ok'; id: string }
  | { status: 'error'; message?: string; details?: { error?: string } }

export type SendDeps = {
  fetchImpl?: typeof fetch
  /** Receives tickets that were accepted, so receipts can be checked later. */
  recordTickets?: (entries: { ticketId: string; token: string }[]) => Promise<void>
  /** Deletes tokens Expo says are dead. */
  removeTokens?: (tokens: string[]) => Promise<void>
}

export type SendResult = { sent: number; failed: number; removed: number }

export const EXPO_TOKEN_RE = /^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]+\]$/

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

export function expoHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }
  if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`
  return headers
}

export async function sendPush(messages: PushMessage[], deps: SendDeps = {}): Promise<SendResult> {
  const result: SendResult = { sent: 0, failed: 0, removed: 0 }
  const valid = messages.filter((m) => EXPO_TOKEN_RE.test(m.to))
  result.failed += messages.length - valid.length
  if (valid.length === 0) return result

  const doFetch = deps.fetchImpl ?? fetch

  for (const batch of chunk(valid, EXPO_BATCH_SIZE)) {
    try {
      const res = await doFetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: expoHeaders(),
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(EXPO_TIMEOUT_MS),
      })
      if (!res.ok) {
        console.error('[push] expo send failed', { status: res.status, count: batch.length })
        result.failed += batch.length
        continue
      }
      const json = (await res.json()) as { data?: ExpoTicket[] }
      const tickets = Array.isArray(json?.data) ? json.data : []

      const accepted: { ticketId: string; token: string }[] = []
      const dead: string[] = []
      batch.forEach((message, i) => {
        const ticket = tickets[i]
        if (ticket?.status === 'ok') {
          result.sent += 1
          accepted.push({ ticketId: ticket.id, token: message.to })
        } else {
          result.failed += 1
          if (ticket?.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') dead.push(message.to)
        }
      })

      if (dead.length > 0 && deps.removeTokens) {
        await deps.removeTokens(dead).catch((err) => console.error('[push] token cleanup failed', err))
        result.removed += dead.length
      }
      if (accepted.length > 0 && deps.recordTickets) {
        await deps.recordTickets(accepted).catch((err) => console.error('[push] ticket record failed', err))
      }
    } catch (err) {
      // timeout, DNS, bad JSON, ...: log (no token values) and move on.
      console.error('[push] expo request error', {
        count: batch.length,
        error: err instanceof Error ? err.message : String(err),
      })
      result.failed += batch.length
    }
  }
  return result
}
