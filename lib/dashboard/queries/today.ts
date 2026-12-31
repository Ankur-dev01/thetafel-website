import 'server-only'

import { createSupabaseServerClient } from '@/lib/supabase/server'
import { amsterdamCivilDate, amsterdamDayBoundsUtc } from '@/lib/dashboard/date/amsterdamDay'
import type { StaffRole } from '@/lib/dashboard/nav'
import type { DashboardAlert } from '@/lib/dashboard/alerts/types'
import { getTodayAlerts as getTodayAlertsImpl } from './alerts'
import { buildDepositJson, type DepositJson } from '@/lib/dashboard/mobile/depositJson'

/**
 * Server-side query helpers for the Vandaag (Today) page. All use the
 * session client so RLS applies; never the admin client.
 *
 * "Today" is the restaurant-local (Europe/Amsterdam) calendar day, computed
 * from the server clock at request time — never the client clock.
 */

// Re-exported for existing callers (the Vandaag page passes this down for
// alert-dismissal scoping) — the implementation now lives in
// lib/dashboard/date/amsterdamDay.ts, shared with D2.1's bookings queries.
export { amsterdamCivilDate }

/** [startOfTodayUtcIso, startOfTomorrowUtcIso) for the restaurant-local day containing `now`. */
function todayBoundsUtc(now: Date): [string, string] {
  const { startUtc, endUtc } = amsterdamDayBoundsUtc(amsterdamCivilDate(now))
  return [startUtc, endUtc]
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type TodayBookingStatus = 'pending' | 'confirmed' | 'attended'
export type TodayBookingSource = 'online' | 'walk_in' | 'phone'

export type TodayBooking = {
  id: string
  booking_ref: string
  slot_time: string
  party_size: number
  status: TodayBookingStatus
  source: TodayBookingSource
  duration_minutes: number
  guest_note: string | null
  attended_at: string | null
  guest_name: string
  guest_anonymised: boolean
  guest_phone: string | null
  zone_name: string | null
  table_labels: string[]
  /** Paid deposit held for this booking (to deduct from the bill at the till), else null. */
  deposit_paid_cents: number | null
  /** App-facing deposit summary (null when there is no deposit). See lib/dashboard/mobile/depositJson.ts. */
  deposit: DepositJson | null
}

export type TodayOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled'
  | 'refunded'

export type TodayOrder = {
  id: string
  order_ref: string
  order_type: 'qr' | 'takeaway'
  status: TodayOrderStatus
  payment_status: string
  total_cents: number
  pickup_time: string | null
  created_at: string
  table_id: string | null
  tab_id: string | null
  guest_name: string | null
  guest_anonymised: boolean
  ready_notified_at: string | null
  /** Status of the tab this order sits on ('open' | 'settled' | 'cancelled'), or null when not on a tab. */
  tab_status: string | null
}

/** One open tab, for the app's "1 open rekening — €42 nog te betalen" link (APP-9). */
export type OpenTabSummary = { id: string; table_label: string | null; total_cents: number }

export type OpenTabsTile = { count: number; total_cents: number; tabs: OpenTabSummary[] }

export type TodayPayload = {
  alerts: DashboardAlert[]
  tiles: {
    bookings: { count: number; covers: number }
    orders: { count: number; revenue_cents: number }
    open_tabs: OpenTabsTile
    expected_guests: { covers: number }
  }
  bookings: TodayBooking[]
  orders: TodayOrder[]
  now_iso: string
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

const TIMELINE_BOOKING_STATUSES: TodayBookingStatus[] = ['pending', 'confirmed', 'attended']
/**
 * "Bestellingen vandaag" counts every order the restaurant took today —
 * still in the kitchen, served, or already completed. Only orders that did
 * not happen (cancelled) or were handed back (refunded) are left out. Before
 * this, a completed order dropped out of the count, so the tile said 0 while
 * the Orders page listed it under "Completed".
 */
const ORDER_TILE_EXCLUDED_STATUSES: TodayOrderStatus[] = ['cancelled', 'refunded']

/**
 * Revenue-so-far counts paid orders (PRD §Today: "revenue-so-far for paid
 * orders"). A QR order on a tab keeps payment_status='open_tab' even after
 * the tab is settled at the till, so an order whose tab is settled counts as
 * paid too.
 */
function isPaidOrder(o: TodayOrder): boolean {
  if (o.status === 'cancelled' || o.status === 'refunded') return false
  if (o.payment_status === 'paid') return true
  return o.payment_status === 'open_tab' && o.tab_status === 'settled'
}

type BookingJoinRow = {
  id: string
  booking_ref: string
  slot_time: string
  party_size: number
  status: TodayBookingStatus
  source: TodayBookingSource
  duration_minutes: number
  guest_note: string | null
  attended_at: string | null
  deposit_amount_cents: number | null
  deposit_currency: string | null
  deposit_intent_id: string | null
  guest_name: string | null
  guest_phone: string | null
  guest: { anonymised_at?: string | null } | null
  zone: { name: string | null } | null
  booking_tables: { restaurant_tables: { label: string | null } | null }[] | null
}

export async function getTodayBookings(
  restaurantId: string,
  now: Date = new Date()
): Promise<TodayBooking[]> {
  const supabase = await createSupabaseServerClient()
  const [start, end] = todayBoundsUtc(now)

  const { data, error } = await supabase
    .from('bookings')
    .select(
      `id, booking_ref, slot_time, party_size, status, source, duration_minutes, guest_note, attended_at,
       deposit_amount_cents, deposit_currency, deposit_intent_id,
       guest_name, guest_phone,
       guest:guests(anonymised_at),
       zone:zones(name),
       booking_tables(restaurant_tables(label))`
    )
    .eq('restaurant_id', restaurantId)
    .gte('slot_time', start)
    .lt('slot_time', end)
    .in('status', TIMELINE_BOOKING_STATUSES)
    .order('slot_time', { ascending: true })

  if (error) throw error

  const rows = (data ?? []) as unknown as BookingJoinRow[]
  const intentIds = rows.map((r) => r.deposit_intent_id).filter((id): id is string => id !== null)
  const paidIntentIds = new Set<string>()
  const intentStatusById = new Map<string, string>()
  if (intentIds.length > 0) {
    const { data: intents } = await supabase.from('payment_intents').select('id, status').in('id', intentIds)
    for (const i of intents ?? []) {
      intentStatusById.set(i.id as string, i.status as string)
      if (i.status === 'paid') paidIntentIds.add(i.id as string)
    }
  }

  return rows.map((row) => ({
    id: row.id,
    booking_ref: row.booking_ref,
    slot_time: row.slot_time,
    party_size: row.party_size,
    status: row.status,
    source: row.source,
    duration_minutes: row.duration_minutes,
    guest_note: row.guest_note,
    attended_at: row.attended_at,
    guest_name: row.guest?.anonymised_at ? '' : row.guest_name ?? '',
    guest_phone: row.guest?.anonymised_at ? null : row.guest_phone ?? null,
    guest_anonymised: Boolean(row.guest?.anonymised_at),
    zone_name: row.zone?.name ?? null,
    table_labels: (row.booking_tables ?? [])
      .map((bt) => bt.restaurant_tables?.label)
      .filter((label): label is string => Boolean(label)),
    deposit_paid_cents:
      row.deposit_intent_id !== null &&
      paidIntentIds.has(row.deposit_intent_id) &&
      (row.deposit_amount_cents ?? 0) > 0
        ? row.deposit_amount_cents
        : null,
    deposit: buildDepositJson({
      amountCents: row.deposit_amount_cents,
      currency: row.deposit_currency,
      intentStatus: row.deposit_intent_id !== null ? (intentStatusById.get(row.deposit_intent_id) ?? null) : null,
      bookingStatus: row.status,
      cancelledBy: null,
      cancellationReason: null,
      attendedAt: row.attended_at,
    }),
  }))
}

type OrderJoinRow = {
  id: string
  order_ref: string
  order_type: 'qr' | 'takeaway'
  status: TodayOrderStatus
  payment_status: string
  total_cents: number
  pickup_time: string | null
  created_at: string
  table_id: string | null
  tab_id: string | null
  ready_notified_at: string | null
  guest_name: string | null
  guest: { anonymised_at?: string | null } | null
  tab: { status: string | null } | null
}

export async function getTodayOrders(
  restaurantId: string,
  now: Date = new Date()
): Promise<TodayOrder[]> {
  const supabase = await createSupabaseServerClient()
  const [start, end] = todayBoundsUtc(now)

  const { data, error } = await supabase
    .from('orders')
    .select(
      `id, order_ref, order_type, status, payment_status, total_cents, pickup_time, created_at,
       table_id, tab_id, ready_notified_at,
       guest_name,
       guest:guests(anonymised_at),
       tab:tabs(status)`
    )
    .eq('restaurant_id', restaurantId)
    .or(
      `and(created_at.gte.${start},created_at.lt.${end}),and(pickup_time.gte.${start},pickup_time.lt.${end})`
    )
    .order('created_at', { ascending: false })

  if (error) throw error

  return ((data ?? []) as unknown as OrderJoinRow[]).map((row) => ({
    id: row.id,
    order_ref: row.order_ref,
    order_type: row.order_type,
    status: row.status,
    payment_status: row.payment_status,
    total_cents: row.total_cents,
    pickup_time: row.pickup_time,
    created_at: row.created_at,
    table_id: row.table_id,
    tab_id: row.tab_id,
    guest_name: row.guest?.anonymised_at ? null : row.guest_name ?? null,
    guest_anonymised: Boolean(row.guest?.anonymised_at),
    ready_notified_at: row.ready_notified_at,
    tab_status: row.tab?.status ?? null,
  }))
}

export async function getOpenTabs(restaurantId: string): Promise<OpenTabsTile> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('tabs')
    .select('id, total_cents, opened_at, table:restaurant_tables(label)')
    .eq('restaurant_id', restaurantId)
    .eq('status', 'open')
    .order('opened_at', { ascending: true })

  if (error) throw error

  const rows = (data ?? []) as unknown as {
    id: string
    total_cents: number
    table: { label: string | null } | null
  }[]
  return {
    count: rows.length,
    total_cents: rows.reduce((sum, r) => sum + r.total_cents, 0),
    tabs: rows.map((r) => ({ id: r.id, table_label: r.table?.label ?? null, total_cents: r.total_cents })),
  }
}

/**
 * Pure function — derives "Verwachte gasten" from the already-fetched
 * booking list rather than a second DB round-trip. Sums party_size across
 * bookings still ahead of `now` with a non-terminal status.
 */
export function getVerwachteGasten(todayBookings: TodayBooking[], now: Date): number {
  return todayBookings
    .filter(
      (b) =>
        new Date(b.slot_time) >= now &&
        (b.status === 'pending' || b.status === 'confirmed')
    )
    .reduce((sum, b) => sum + b.party_size, 0)
}

export async function getTodayPayload(
  restaurantId: string,
  now: Date = new Date(),
  role: StaffRole
): Promise<TodayPayload> {
  const [startOfTodayIso] = todayBoundsUtc(now)

  const [bookings, orders, openTabs, alerts] = await Promise.all([
    getTodayBookings(restaurantId, now),
    getTodayOrders(restaurantId, now),
    getOpenTabs(restaurantId),
    getTodayAlertsImpl(restaurantId, now, role, startOfTodayIso),
  ])

  const ordersForTiles = orders.filter((o) => !ORDER_TILE_EXCLUDED_STATUSES.includes(o.status))
  const revenueOrders = orders.filter(isPaidOrder)

  return {
    alerts,
    tiles: {
      bookings: {
        count: bookings.length,
        covers: bookings.reduce((sum, b) => sum + b.party_size, 0),
      },
      orders: {
        count: ordersForTiles.length,
        revenue_cents: revenueOrders.reduce((sum, o) => sum + o.total_cents, 0),
      },
      open_tabs: openTabs,
      expected_guests: { covers: getVerwachteGasten(bookings, now) },
    },
    bookings,
    orders,
    now_iso: now.toISOString(),
  }
}
