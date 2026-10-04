// ⚠ DEV-ONLY FIXTURE — NOT PRODUCTION DATA.
//
// Used strictly when the live GET /api/dashboard/orders returns
// UNAUTHENTICATED inside __DEV__. Mutations are NEVER stubbed; a 401 there
// still surfaces "Not connected to production yet." — no local mutation.
// The fixture object is regenerated on demand so mutations that "should"
// change state simply don't (the operator sees the same synthetic data),
// which mirrors what happens against production without the Bearer branch.

import type { OrderListRow, OrdersPayload } from '@/lib/orders/types';

function iso(minutesAgo: number): string {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() - minutesAgo);
  return d.toISOString();
}

export function makeOrdersFixture(): OrdersPayload {
  const now = new Date();
  const active: OrderListRow[] = [
    row({
      id: 'fx-o-p1',
      ref: 'FX-2001',
      type: 'qr',
      status: 'pending',
      payment_status: 'paid',
      total_cents: 3450,
      created: iso(2),
      table_label: '7',
      guest: 'FIXTURE · Sample Guest',
      items: 3,
    }),
    row({
      id: 'fx-o-p2',
      ref: 'FX-2002',
      type: 'takeaway',
      status: 'pending',
      payment_status: 'paid',
      total_cents: 1890,
      created: iso(4),
      pickup: iso(-15),
      guest: 'FIXTURE · Sofie B.',
      items: 2,
    }),
    row({
      id: 'fx-o-pr1',
      ref: 'FX-2010',
      type: 'qr',
      status: 'preparing',
      payment_status: 'paid',
      total_cents: 4720,
      created: iso(8),
      table_label: '3',
      guest: 'FIXTURE · Sample Guest',
      items: 4,
    }),
    row({
      id: 'fx-o-r-qr',
      ref: 'FX-2020',
      type: 'qr',
      status: 'ready',
      payment_status: 'paid',
      total_cents: 2640,
      created: iso(14),
      table_label: '5',
      guest: 'FIXTURE · Sample',
      items: 2,
    }),
    row({
      id: 'fx-o-r-ta',
      ref: 'FX-2021',
      type: 'takeaway',
      status: 'ready',
      payment_status: 'paid',
      total_cents: 1650,
      created: iso(18),
      pickup: iso(-2),
      guest: 'FIXTURE · Jan de B.',
      items: 1,
    }),
    row({
      id: 'fx-o-s1',
      ref: 'FX-2030',
      type: 'qr',
      status: 'served',
      payment_status: 'paid',
      total_cents: 8620,
      created: iso(35),
      table_label: '9',
      tab_id: 'fx-tab-9',
      guest: null,
      items: 6,
    }),
  ];

  const completedToday: OrderListRow[] = [
    row({
      id: 'fx-o-c1',
      ref: 'FX-1998',
      type: 'takeaway',
      status: 'completed',
      payment_status: 'paid',
      total_cents: 2450,
      created: iso(60),
      pickup: iso(45),
      guest: 'FIXTURE · Merel J.',
      items: 2,
    }),
    row({
      id: 'fx-o-c2',
      ref: 'FX-1990',
      type: 'qr',
      status: 'cancelled',
      payment_status: 'refunded',
      total_cents: 1780,
      created: iso(90),
      table_label: '12',
      guest: 'FIXTURE · Sample',
      items: 1,
    }),
    row({
      id: 'fx-o-c3',
      ref: 'FX-1980',
      type: 'takeaway',
      status: 'completed',
      payment_status: 'cash',
      total_cents: 3120,
      created: iso(120),
      guest: 'FIXTURE · Walk-in',
      items: 3,
    }),
  ];

  const allCreatedAt = [...active, ...completedToday].map((o) => o.created_at);
  const server_max_created_at =
    allCreatedAt.length > 0
      ? allCreatedAt.reduce((max, i) => (i > max ? i : max))
      : null;

  return {
    active,
    completedToday,
    now_iso: now.toISOString(),
    server_max_created_at,
  };
}

type RowIn = {
  id: string;
  ref: string;
  type: OrderListRow['order_type'];
  status: OrderListRow['status'];
  payment_status: string;
  total_cents: number;
  created: string;
  pickup?: string;
  table_label?: string;
  tab_id?: string;
  guest: string | null;
  items: number;
};

function row(i: RowIn): OrderListRow {
  const subtotal = Math.round(i.total_cents / 1.09);
  return {
    id: i.id,
    order_ref: i.ref,
    order_type: i.type,
    status: i.status,
    payment_status: i.payment_status,
    total_cents: i.total_cents,
    subtotal_cents: subtotal,
    vat_cents: i.total_cents - subtotal,
    created_at: i.created,
    pickup_time: i.pickup ?? null,
    table_id: i.table_label ? `fx-table-${i.table_label}` : null,
    tab_id: i.tab_id ?? null,
    guest_id: i.guest ? `fx-guest-${i.id}` : null,
    table_label: i.table_label ?? null,
    guest_name: i.guest,
    item_count: i.items,
  };
}
