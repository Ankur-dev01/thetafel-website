// lib/push/notify.ts
//
// Who gets a push for a new order / new booking, and what it says. Takes the service-role
// client and the send function as parameters (no 'server-only'), so it is unit-testable;
// lib/push/server.ts wires the real ones.
//
// Rules (LAUNCH-2):
//   * order   → every ACTIVE staff member of that restaurant whose role can read orders
//               (owner, manager, service AND kitchen), who has a registered token.
//   * booking → active staff whose role can read bookings (kitchen excluded), and only when
//               the restaurant's notify_restaurant_new_booking toggle is on.
//   * each recipient gets their own restaurant_staff.language (nl default).
//   * NO guest name or any other personal data in title/body: order ref, table or
//     pickup, item count; booking date, time and party size.

import type { SupabaseClient } from '@supabase/supabase-js'
import { can, type DashboardAction } from '../dashboard/permissions'
import type { StaffRole } from '../dashboard/nav'
import type { PushMessage, SendResult } from './send'

type Lang = 'nl' | 'en'
type Send = (messages: PushMessage[]) => Promise<SendResult>

const TZ = 'Europe/Amsterdam'

/**
 * APP-11: new-order pushes ring the app's own chime. Android fixes a channel's sound when the
 * channel is created, so the custom sound lives on a NEW channel id (`orders_alert_v1`, made by
 * app builds from APP-11 on). Older builds don't have it; Android then falls back to the app's
 * default channel, which still makes the default sound. iOS plays the bundled file by name.
 */
export const ORDER_PUSH_CHANNEL_ID = 'orders_alert_v1'
export const ORDER_PUSH_SOUND = 'new_order.wav'
export const BOOKING_PUSH_CHANNEL_ID = 'bookings'

// ── Pure message builders ────────────────────────────────────────────────────

export function buildOrderPush(args: {
  lang: Lang
  orderId: string
  orderRef: string
  orderType: string
  tableLabel: string | null
  itemCount: number
}): Omit<PushMessage, 'to'> {
  const { lang, orderId, orderRef, orderType, tableLabel, itemCount } = args
  const where =
    orderType === 'qr'
      ? tableLabel
        ? lang === 'nl' ? `Tafel ${tableLabel}` : `Table ${tableLabel}`
        : 'QR'
      : lang === 'nl' ? 'Afhalen' : 'Takeaway'
  const items = `${itemCount} ${itemCount === 1 ? 'item' : 'items'}` // same word in nl and en
  return {
    title: lang === 'nl' ? 'Nieuwe bestelling' : 'New order',
    body: `${orderRef} · ${where} · ${items}`,
    data: { type: 'order', id: orderId },
    sound: ORDER_PUSH_SOUND,
    channelId: ORDER_PUSH_CHANNEL_ID,
    priority: 'high',
  }
}

export function formatSlotForPush(slotIso: string, lang: Lang): string {
  const d = new Date(slotIso)
  const date = new Intl.DateTimeFormat(lang === 'nl' ? 'nl-NL' : 'en-GB', {
    timeZone: TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
    .format(d)
    .replace(/\./g, '')
  const time = new Intl.DateTimeFormat('nl-NL', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
  return `${date} · ${time}`
}

export function buildBookingPush(args: {
  lang: Lang
  bookingId: string
  slotIso: string
  partySize: number
}): Omit<PushMessage, 'to'> {
  const { lang, bookingId, slotIso, partySize } = args
  const people = lang === 'nl' ? `${partySize} ${partySize === 1 ? 'persoon' : 'personen'}` : `${partySize} ${partySize === 1 ? 'guest' : 'guests'}`
  return {
    title: lang === 'nl' ? 'Nieuwe reservering' : 'New booking',
    body: `${formatSlotForPush(slotIso, lang)} · ${people}`,
    data: { type: 'booking', id: bookingId },
    sound: 'default',
    channelId: BOOKING_PUSH_CHANNEL_ID,
    priority: 'high',
  }
}

// ── Recipients ───────────────────────────────────────────────────────────────

type TokenRow = { user_id: string; expo_token: string }
type StaffRow = { user_id: string; role: StaffRole; language: string | null }

/** Registered tokens of active staff whose role holds `action`, with that staff member's language. */
export async function recipientsFor(
  admin: SupabaseClient,
  restaurantId: string,
  action: DashboardAction,
): Promise<{ token: string; lang: Lang }[]> {
  const { data: tokens } = await admin
    .from('staff_push_tokens')
    .select('user_id, expo_token')
    .eq('restaurant_id', restaurantId)
  const tokenRows = (tokens ?? []) as TokenRow[]
  if (tokenRows.length === 0) return []

  const { data: staff } = await admin
    .from('restaurant_staff')
    .select('user_id, role, language')
    .eq('restaurant_id', restaurantId)
    .is('deactivated_at', null)
    .in('user_id', [...new Set(tokenRows.map((t) => t.user_id))])
  const byUser = new Map((staff ?? ([] as StaffRow[])).map((s) => [(s as StaffRow).user_id, s as StaffRow]))

  const out: { token: string; lang: Lang }[] = []
  for (const t of tokenRows) {
    const s = byUser.get(t.user_id)
    if (!s || !can(s.role, action)) continue
    out.push({ token: t.expo_token, lang: s.language === 'en' ? 'en' : 'nl' })
  }
  return out
}

// ── Triggers ─────────────────────────────────────────────────────────────────

type OrderRow = { id: string; restaurant_id: string; order_ref: string; order_type: string; table_id: string | null }

/** New order (paid takeaway/QR, or a QR pay-at-table order the moment it is placed). */
export async function notifyNewOrder(admin: SupabaseClient, orderId: string, send: Send): Promise<SendResult | null> {
  const { data: order } = await admin
    .from('orders')
    .select('id, restaurant_id, order_ref, order_type, table_id')
    .eq('id', orderId)
    .maybeSingle<OrderRow>()
  if (!order) return null

  const recipients = await recipientsFor(admin, order.restaurant_id, 'order.read')
  if (recipients.length === 0) return null

  const [{ data: items }, tableRes] = await Promise.all([
    admin.from('order_items').select('quantity').eq('order_id', orderId),
    order.table_id
      ? admin.from('restaurant_tables').select('label').eq('id', order.table_id).maybeSingle<{ label: string | null }>()
      : Promise.resolve({ data: null as { label: string | null } | null }),
  ])
  const itemCount = ((items ?? []) as { quantity: number | null }[]).reduce((n, i) => n + (i.quantity ?? 1), 0)
  const tableLabel = tableRes.data?.label ?? null

  const messages: PushMessage[] = recipients.map((r) => ({
    to: r.token,
    ...buildOrderPush({
      lang: r.lang,
      orderId: order.id,
      orderRef: order.order_ref,
      orderType: order.order_type,
      tableLabel,
      itemCount,
    }),
  }))
  return send(messages)
}

/** New online booking. Respects the restaurant's notify_restaurant_new_booking toggle. */
export async function notifyNewBooking(
  admin: SupabaseClient,
  args: { restaurantId: string; bookingId: string; slotIso: string; partySize: number },
  send: Send,
): Promise<SendResult | null> {
  const { data: restaurant } = await admin
    .from('restaurants')
    .select('notify_restaurant_new_booking')
    .eq('id', args.restaurantId)
    .maybeSingle<{ notify_restaurant_new_booking: boolean | null }>()
  if (!restaurant || restaurant.notify_restaurant_new_booking === false) return null

  const recipients = await recipientsFor(admin, args.restaurantId, 'booking.read')
  if (recipients.length === 0) return null

  const messages: PushMessage[] = recipients.map((r) => ({
    to: r.token,
    ...buildBookingPush({ lang: r.lang, bookingId: args.bookingId, slotIso: args.slotIso, partySize: args.partySize }),
  }))
  return send(messages)
}
