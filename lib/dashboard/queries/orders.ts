import 'server-only'

import { createSupabaseServerClient } from '@/lib/supabase/server'
import { amsterdamDayBoundsUtc, amsterdamCivilDate } from '@/lib/dashboard/date/amsterdamDay'
import { ACTIVE_ORDER_STATUSES, TERMINAL_ORDER_STATUSES } from '@/lib/dashboard/format/orderStatus'
import type { OrderStatus } from '@/lib/orders/transitionOrderStatus'
import { awaitsTabClose, nextOrderStatus } from '@/lib/orders/nextStatus'
import { ORDER_LINE_NAME_EN_EMBED, nameEnFromEmbed } from '@/lib/orders/lineName'

/**
 * Order-queue query helpers (D3.1). Session client throughout — RLS scopes
 * every read to the caller's own restaurant; `restaurant_id` filters are
 * belt-and-braces on top of that, never the only guard.
 */

export type OrderListRow = {
  id: string
  order_ref: string
  order_type: 'qr' | 'takeaway'
  status: OrderStatus
  payment_status: string
  total_cents: number
  subtotal_cents: number
  vat_cents: number
  created_at: string
  pickup_time: string | null
  table_id: string | null
  tab_id: string | null
  guest_id: string | null
  table_label: string | null
  guest_name: string | null
  /** GDPR-anonymised guest: render "Verwijderde gast", never the placeholder name. */
  guest_anonymised: boolean
  item_count: number
  /** Status the advance endpoint accepts next (lib/orders/nextStatus.ts), or null: no advance button. */
  next_status: OrderStatus | null
  /** Served on a still-open tab: finished by closing the tab, not per order. */
  awaits_tab_close: boolean
  /** What the guest ordered, in the order it was added — so staff can see what to cook without opening the order. */
  items: OrderLine[]
  /** Guest's note for the whole order (allergies, "no onions", ...). */
  guest_note: string | null
}

export type OrderLine = {
  id: string
  quantity: number
  name_snapshot: string
  /** English name of the dish, read live from the menu. Null when none. */
  name_en: string | null
  item_notes: string | null
  modifiers: unknown
  unit_price_cents: number
  line_total_cents: number
}

export type ActiveOrder = OrderListRow
export type CompletedOrder = OrderListRow

export type OrderItemDetail = {
  id: string
  quantity: number
  unit_price_cents: number
  line_total_cents: number
  item_notes: string | null
  modifiers: unknown
  name_snapshot: string
  /** English name of the dish, read live from the menu. Null when none. */
  name_en: string | null
}

export type OrderDetailPayload = {
  order: OrderListRow & { guest_phone: string | null; guest_note: string | null }
  items: OrderItemDetail[]
}

export type OrdersPayload = {
  active: ActiveOrder[]
  completedToday: CompletedOrder[]
  now_iso: string
  server_max_created_at: string | null
}

type OrderListJoinRow = {
  id: string
  order_ref: string
  order_type: 'qr' | 'takeaway'
  status: OrderStatus
  payment_status: string
  total_cents: number
  subtotal_cents: number
  vat_cents: number
  created_at: string
  pickup_time: string | null
  table_id: string | null
  tab_id: string | null
  guest_id: string | null
  table: { label: string | null } | null
  guest: { full_name: string | null; anonymised_at?: string | null } | null
  order_items: { count: number }[] | null
  lines: (Omit<OrderLine, 'name_en'> & { created_at: string; menu_item: unknown })[] | null
  tab: { status: string | null } | null
  guest_note: string | null
}

const ORDER_LINES_SELECT = `lines:order_items(id, quantity, name_snapshot, item_notes, modifiers, unit_price_cents, line_total_cents, created_at, ${ORDER_LINE_NAME_EN_EMBED})`

const ORDER_LIST_SELECT = `id, order_ref, order_type, status, payment_status, total_cents, subtotal_cents, vat_cents,
       created_at, pickup_time, table_id, tab_id, guest_id, guest_note,
       table:restaurant_tables(label),
       guest:guests(full_name, anonymised_at),
       order_items(count),
       ${ORDER_LINES_SELECT},
       tab:tabs(status)`

function toOrderLines(lines: OrderListJoinRow['lines']): OrderLine[] {
  return [...(lines ?? [])]
    .sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0))
    .map((l) => ({
      id: l.id,
      quantity: l.quantity,
      name_snapshot: l.name_snapshot,
      name_en: nameEnFromEmbed(l.menu_item),
      item_notes: l.item_notes,
      modifiers: l.modifiers,
      unit_price_cents: l.unit_price_cents,
      line_total_cents: l.line_total_cents,
    }))
}

function toOrderListRow(row: OrderListJoinRow): OrderListRow {
  const ctx = { orderType: row.order_type, onOpenTab: row.tab?.status === 'open' }
  return {
    id: row.id,
    order_ref: row.order_ref,
    order_type: row.order_type,
    status: row.status,
    payment_status: row.payment_status,
    total_cents: row.total_cents,
    subtotal_cents: row.subtotal_cents,
    vat_cents: row.vat_cents,
    created_at: row.created_at,
    pickup_time: row.pickup_time,
    table_id: row.table_id,
    tab_id: row.tab_id,
    guest_id: row.guest_id,
    table_label: row.table?.label ?? null,
    guest_name: row.guest?.anonymised_at ? null : row.guest?.full_name ?? null,
    guest_anonymised: Boolean(row.guest?.anonymised_at),
    item_count: row.order_items?.[0]?.count ?? 0,
    next_status: nextOrderStatus(row.status, ctx),
    awaits_tab_close: awaitsTabClose(row.status, ctx),
    items: toOrderLines(row.lines),
    guest_note: row.guest_note ?? null,
  }
}

/** Every order not yet in a terminal state, oldest first (FIFO — kitchen works top-down). */
export async function getActiveOrders(restaurantId: string): Promise<ActiveOrder[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_LIST_SELECT)
    .eq('restaurant_id', restaurantId)
    .in('status', ACTIVE_ORDER_STATUSES)
    .order('created_at', { ascending: true })
  if (error) throw error
  return ((data ?? []) as unknown as OrderListJoinRow[]).map(toOrderListRow)
}

/** Terminal-status orders from today (Amsterdam civil day: created or picked up today), most recent first. */
export async function getCompletedOrdersToday(restaurantId: string, now: Date): Promise<CompletedOrder[]> {
  const supabase = await createSupabaseServerClient()
  const { startUtc, endUtc } = amsterdamDayBoundsUtc(amsterdamCivilDate(now))

  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_LIST_SELECT)
    .eq('restaurant_id', restaurantId)
    .in('status', TERMINAL_ORDER_STATUSES)
    // Same "today" as the Today page's order tile: placed today, or a
    // takeaway picked up today — so the two pages never disagree.
    .or(
      `and(created_at.gte.${startUtc},created_at.lt.${endUtc}),and(pickup_time.gte.${startUtc},pickup_time.lt.${endUtc})`,
    )
    .order('created_at', { ascending: false })
  if (error) throw error
  return ((data ?? []) as unknown as OrderListJoinRow[]).map(toOrderListRow)
}

export type OrderHistoryPayload = {
  /** Amsterdam civil date shown, YYYY-MM-DD. */
  date: string
  orders: OrderListRow[]
  /** Orders that count toward the day's takings (not cancelled or refunded). */
  revenue_cents: number
  /** True when the day had more orders than one page returns. */
  truncated: boolean
}

const HISTORY_LIMIT = 500

/**
 * Every order of one Amsterdam civil day, newest first, whatever its status.
 * "Of that day" follows the Orders page rule: placed that day, or a takeaway
 * picked up that day.
 */
export async function getOrderHistory(restaurantId: string, civilDate: string): Promise<OrderHistoryPayload> {
  const supabase = await createSupabaseServerClient()
  const { startUtc, endUtc } = amsterdamDayBoundsUtc(civilDate)

  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_LIST_SELECT)
    .eq('restaurant_id', restaurantId)
    .or(
      `and(created_at.gte.${startUtc},created_at.lt.${endUtc}),and(pickup_time.gte.${startUtc},pickup_time.lt.${endUtc})`,
    )
    .order('created_at', { ascending: false })
    .limit(HISTORY_LIMIT + 1)
  if (error) throw error

  const rows = ((data ?? []) as unknown as OrderListJoinRow[]).map(toOrderListRow)
  const orders = rows.slice(0, HISTORY_LIMIT)
  const revenue_cents = orders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
    .reduce((sum, o) => sum + o.total_cents, 0)

  return { date: civilDate, orders, revenue_cents, truncated: rows.length > HISTORY_LIMIT }
}

/** One order, scoped to `restaurantId` explicitly (RLS is the belt, this is the braces), plus its item lines. */
export async function getOrderById(restaurantId: string, orderId: string): Promise<OrderDetailPayload | null> {
  const supabase = await createSupabaseServerClient()

  const { data: orderRow, error: orderError } = await supabase
    .from('orders')
    .select(
      `id, order_ref, order_type, status, payment_status, total_cents, subtotal_cents, vat_cents,
       created_at, pickup_time, table_id, tab_id, guest_id, guest_note,
       table:restaurant_tables(label),
       guest:guests(full_name, phone, anonymised_at),
       order_items(count),
       ${ORDER_LINES_SELECT},
       tab:tabs(status)`,
    )
    .eq('restaurant_id', restaurantId)
    .eq('id', orderId)
    .maybeSingle()

  if (orderError) throw orderError
  if (!orderRow) return null

  type RawRow = OrderListJoinRow & { guest_note: string | null; guest: { full_name: string | null; phone: string | null; anonymised_at?: string | null } | null }
  const row = orderRow as unknown as RawRow

  const { data: itemRows, error: itemsError } = await supabase
    .from('order_items')
    .select(`id, quantity, unit_price_cents, line_total_cents, item_notes, modifiers, name_snapshot, ${ORDER_LINE_NAME_EN_EMBED}`)
    .eq('order_id', orderId)
    .order('created_at', { ascending: true })
  if (itemsError) throw itemsError

  const items: OrderItemDetail[] = (itemRows ?? []).map((r) => ({
    id: r.id,
    quantity: r.quantity,
    unit_price_cents: r.unit_price_cents,
    line_total_cents: r.line_total_cents,
    item_notes: r.item_notes,
    modifiers: r.modifiers,
    name_snapshot: r.name_snapshot,
    name_en: nameEnFromEmbed((r as { menu_item?: unknown }).menu_item),
  }))

  return {
    order: {
      ...toOrderListRow(row),
      guest_phone: row.guest?.anonymised_at ? null : row.guest?.phone ?? null,
      guest_note: row.guest_note,
    },
    items,
  }
}

/** Composed payload for the initial page render and every poll. */
export async function getOrdersPayload(restaurantId: string, now: Date = new Date()): Promise<OrdersPayload> {
  const [active, completedToday] = await Promise.all([
    getActiveOrders(restaurantId),
    getCompletedOrdersToday(restaurantId, now),
  ])

  const allCreatedAt = [...active, ...completedToday].map((o) => o.created_at)
  const server_max_created_at =
    allCreatedAt.length > 0 ? allCreatedAt.reduce((max, iso) => (iso > max ? iso : max)) : null

  return {
    active,
    completedToday,
    now_iso: now.toISOString(),
    server_max_created_at,
  }
}
