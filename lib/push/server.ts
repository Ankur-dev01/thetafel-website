import 'server-only'
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { notifyNewBooking, notifyNewOrder } from './notify'
import { e2ePushFetch } from './e2eStub'
import { processPushReceipts, recordTickets } from './receipts'
import { sendPush, type PushMessage, type SendResult } from './send'

type Admin = Awaited<ReturnType<typeof createSupabaseServerClientAdmin>>

/** Deletes tokens Expo reported dead. */
export async function removePushTokens(admin: Admin, tokens: string[]): Promise<void> {
  if (tokens.length === 0) return
  await admin.from('staff_push_tokens').delete().in('expo_token', tokens)
}

function senderFor(admin: Admin, restaurantId: string | null) {
  return (messages: PushMessage[]): Promise<SendResult> =>
    sendPush(messages, {
      fetchImpl: e2ePushFetch(admin, restaurantId),
      recordTickets: (entries) => recordTickets(entries),
      removeTokens: (tokens) => removePushTokens(admin, tokens),
    })
}

/**
 * Audit trail for a push attempt (APP-8): `push.sent` when at least one device accepted it,
 * `push.failed` when none did or the attempt threw. Ids and counts only, never tokens or
 * message text. Skipped pushes (no recipient devices, or the restaurant turned new-booking
 * pushes off) are not logged. Never throws (dashboardAudit swallows its own errors).
 */
async function auditPush(args: {
  kind: 'order' | 'booking'
  restaurantId: string | null
  bookingId?: string
  orderId?: string
  result: SendResult | 'error'
}): Promise<void> {
  if (!args.restaurantId) return
  const { result } = args
  const ok = result !== 'error' && result.sent > 0
  await dashboardAudit({
    restaurantId: args.restaurantId,
    eventType: ok ? 'push.sent' : 'push.failed',
    eventData:
      result === 'error'
        ? { kind: args.kind, reason: 'error' }
        : { kind: args.kind, sent: result.sent, failed: result.failed, removed: result.removed },
    bookingId: args.bookingId,
    orderId: args.orderId,
  })
}

/**
 * Push for a new order. Fire-and-forget from the caller's `after()`: NEVER throws, so an
 * order can never fail because of a push problem.
 */
export async function pushNewOrder(orderId: string): Promise<void> {
  let restaurantId: string | null = null
  try {
    const admin = await createSupabaseServerClientAdmin()
    const { data } = await admin.from('orders').select('restaurant_id').eq('id', orderId).maybeSingle<{ restaurant_id: string }>()
    restaurantId = data?.restaurant_id ?? null
    const result = await notifyNewOrder(admin, orderId, senderFor(admin, restaurantId))
    if (result) await auditPush({ kind: 'order', restaurantId, orderId, result })
  } catch (err) {
    console.error('[push] new order push failed', { orderId, error: err instanceof Error ? err.message : String(err) })
    await auditPush({ kind: 'order', restaurantId, orderId, result: 'error' })
  }
}

/** Push for a new online booking. Never throws. */
export async function pushNewBooking(args: {
  restaurantId: string
  bookingId: string
  slotIso: string
  partySize: number
}): Promise<void> {
  try {
    const admin = await createSupabaseServerClientAdmin()
    const result = await notifyNewBooking(admin, args, senderFor(admin, args.restaurantId))
    if (result) {
      await auditPush({ kind: 'booking', restaurantId: args.restaurantId, bookingId: args.bookingId, result })
    }
  } catch (err) {
    console.error('[push] new booking push failed', { bookingId: args.bookingId, error: err instanceof Error ? err.message : String(err) })
    await auditPush({ kind: 'booking', restaurantId: args.restaurantId, bookingId: args.bookingId, result: 'error' })
  }
}

/** Cron: read receipts of earlier pushes and drop dead tokens. Never throws. */
export async function runPushReceipts(): Promise<{ checked: number; unregistered: number }> {
  try {
    const admin = await createSupabaseServerClientAdmin()
    return await processPushReceipts({ removeTokens: (tokens) => removePushTokens(admin, tokens) })
  } catch (err) {
    console.error('[push] receipts job failed', err)
    return { checked: 0, unregistered: 0 }
  }
}
