// Types mirrored from `lib/dashboard/queries/tabs.ts` on the website.
// List shapes come from GET /api/dashboard/tabs; TabDetailPayload (one tab
// with its orders and items) from GET /api/dashboard/tabs/[id].

import type { OrderStatus, OrderType } from '@/lib/orders/types';

export type OpenTab = {
  id: string;
  opened_at: string;
  total_cents: number;
  table_id: string;
  table_label: string | null;
  order_count: number;
  guest_count: number;
};

export type TabsTotals = {
  open_count: number;
  outstanding_cents: number;
  stale_count: number;
};

export type TabsPayload = {
  tabs: OpenTab[];
  totals: TabsTotals;
  now_iso: string;
};

export type TabFilterKey = 'all' | 'stale';

type Label = { nl: string; en: string };

export const TAB_FILTER_LABELS: Record<TabFilterKey, Label> = {
  all: { nl: 'Alle', en: 'All' },
  stale: { nl: 'Loopt lang', en: 'Stale (>4h)' },
};

// Server settlement enum from POST /tabs/[id]/close.
export type TabSettlement = 'paid_at_table' | 'written_off';

// ── Detail (GET /api/dashboard/tabs/[id]) ────────────────────────────────

/** Live tab status: 'open', or one of the two closed states. */
export type TabStatus = 'open' | 'settled' | 'cancelled';

export type TabOrderItem = {
  id: string;
  order_id: string;
  quantity: number;
  unit_price_cents: number;
  line_total_cents: number;
  item_notes: string | null;
  name_snapshot: string;
  name_en: string | null;
};

export type TabOrder = {
  id: string;
  order_ref: string;
  order_type: OrderType;
  status: OrderStatus;
  payment_status: string;
  total_cents: number;
  subtotal_cents: number;
  vat_cents: number;
  created_at: string;
  guest_note: string | null;
  guest_name: string | null;
  guest_anonymised: boolean;
  items: TabOrderItem[];
};

export type TabDetailPayload = {
  tab: {
    id: string;
    status: TabStatus | string;
    opened_at: string;
    closed_at: string | null;
    total_cents: number;
    table_id: string;
    table_label: string | null;
    settlement: TabSettlement | null;
    write_off_reason: string | null;
    closed_by_display_name: string | null;
  };
  orders: TabOrder[];
};
