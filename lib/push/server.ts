import 'server-only'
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
 * Push for a new order. Fire-and-forget from the caller's `after()`: NEVER throws, so an
 * order can never fail because of a push problem.
 */
export async function pushNewOrder(orderId: string): Promise<void> {
  try {
    const admin = await createSupabaseServerClientAdmin()
    const { data } = await admin.from('orders').select('restaurant_id').eq('id', orderId).maybeSingle<{ restaurant_id: string }>()
    await notifyNewOrder(admin, orderId, senderFor(admin, data?.restaurant_id ?? null))
  } catch (err) {
    console.error('[push] new order push failed', { orderId, error: err instanceof Error ? err.message : String(err) })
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
    await notifyNewBooking(admin, args, senderFor(admin, args.restaurantId))
  } catch (err) {
    console.error('[push] new booking push failed', { bookingId: args.bookingId, error: err instanceof Error ? err.message : String(err) })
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
