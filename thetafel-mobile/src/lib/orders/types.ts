// Types mirrored from `thetafel-website-main/lib/dashboard/queries/orders.ts`
// and `lib/dashboard/format/orderStatus.ts`. Kept intentionally close to the
// server contract so the mobile client can consume responses verbatim.
//
// Item lines arrive on every list row (`items`) and from
// GET /api/dashboard/orders/[id] (OrderDetailPayload).

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export type OrderType = 'qr' | 'takeaway';

export type OrderListRow = {
  id: string;
  order_ref: string;
  order_type: OrderType;
  status: OrderStatus;
  payment_status: string;
  total_cents: number;
  subtotal_cents: number;
  vat_cents: number;
  created_at: string;
  pickup_time: string | null;
  table_id: string | null;
  tab_id: string | null;
  guest_id: string | null;
  table_label: string | null;
  guest_name: string | null;
  item_count: number;
  /** Server-computed next status for the advance endpoint (APP-9); null = no
   *  advance button. Absent on rows from an older server (fallback map used). */
  next_status?: OrderStatus | null;
  /** Served on a still-open tab: finished by closing the tab. */
  awaits_tab_close?: boolean;
  /** What the guest ordered. Absent only on responses from an older server. */
  items?: OrderLine[];
  /** Guest's note for the whole order. */
  guest_note?: string | null;
};

export type OrderLine = {
  id: string;
  quantity: number;
  name_snapshot: string;
  /** English dish name from the live menu. Absent on older servers; null when none. */
  name_en?: string | null;
  item_notes: string | null;
  modifiers: unknown;
  unit_price_cents: number;
  line_total_cents: number;
};

export type OrderDetailPayload = {
  order: OrderListRow & { guest_phone: string | null };
  items: OrderLine[];
};

export type OrderHistoryPayload = {
  /** Restaurant-calendar date, YYYY-MM-DD. */
  date: string;
  orders: OrderListRow[];
  revenue_cents: number;
  truncated: boolean;
};

/** Modifier names for display. The column is free-form jsonb (usually empty). */
export function modifierNames(modifiers: unknown): string[] {
  if (!Array.isArray(modifiers)) return [];
  return modifiers
    .map((m) =>
      typeof m === 'string'
        ? m
        : typeof m === 'object' && m !== null && 'name' in m
          ? String((m as { name: unknown }).name)
          : '',
    )
    .filter((name) => name.length > 0);
}

export type OrdersPayload = {
  active: OrderListRow[];
  completedToday: OrderListRow[];
  now_iso: string;
  server_max_created_at: string | null;
};

type Label = { nl: string; en: string };

export const ORDER_STATUS_LABELS: Record<OrderStatus, Label> = {
  pending: { nl: 'Nieuw', en: 'New' },
  confirmed: { nl: 'Bevestigd', en: 'Confirmed' },
  preparing: { nl: 'In bereiding', en: 'Preparing' },
  ready: { nl: 'Klaar', en: 'Ready' },
  served: { nl: 'Geserveerd', en: 'Served' },
  completed: { nl: 'Afgerond', en: 'Completed' },
  cancelled: { nl: 'Geannuleerd', en: 'Cancelled' },
  refunded: { nl: 'Terugbetaald', en: 'Refunded' },
};

export const ORDER_TYPE_LABELS: Record<OrderType, Label> = {
  qr: { nl: 'QR', en: 'QR' },
  takeaway: { nl: 'Afhalen', en: 'Takeaway' },
};

// Filter chip keys on the mobile list (superset of the visible statuses).
export type OrderFilterKey =
  | 'all'
  | 'pending'
  | 'preparing'
  | 'ready'
  | 'served';

export const ORDER_FILTER_LABELS: Record<OrderFilterKey, Label> = {
  all: { nl: 'Alle', en: 'All' },
  pending: { nl: 'Nieuw', en: 'New' },
  preparing: { nl: 'In bereiding', en: 'Preparing' },
  ready: { nl: 'Klaar', en: 'Ready' },
  served: { nl: 'Geserveerd', en: 'Served' },
};
