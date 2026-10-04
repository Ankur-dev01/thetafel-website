// ⚠ DEV-ONLY FIXTURE — NOT PRODUCTION DATA.
//
// Purpose: let Phase 5 build the Today UI while the backend Bearer branch
// stays un-deployed (see PRD §51 · Phase 5A pre-check). The mobile client
// falls back to this shape only when:
//   - __DEV__ is true, and
//   - the live /api/dashboard/today call returns UNAUTHENTICATED because
//     the deployed backend doesn't yet honor Bearer tokens.
// Every consumer of this data must render the `DevFixtureBanner` so it is
// visually unmistakable that this is not real data.
//
// The shape mirrors `thetafel-website-main/lib/dashboard/queries/today.ts`
// (TodayPayload). Values are obviously synthetic.

import type { TodayPayload } from '@/api';

function iso(hoursFromNow: number): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + hoursFromNow);
  return d.toISOString();
}

export function makeTodayFixture(): TodayPayload {
  return {
    now_iso: new Date().toISOString(),
    tiles: {
      bookings: { count: 12, covers: 34 },
      orders: { count: 7, revenue_cents: 42_150 },
      open_tabs: { count: 3, total_cents: 12_800 },
      expected_guests: { covers: 22 },
    },
    alerts: [
      {
        id: 'orders_ready_stale',
        priority: 2,
        tone: 'warning',
        label_nl: 'FIXTURE · 2 bestellingen wachten op afhaal',
        label_en: 'FIXTURE · 2 orders waiting to be picked up',
        action_href: '/orders',
        action_label_nl: 'Bekijk bestellingen',
        action_label_en: 'View orders',
      },
      {
        id: 'bookings_deposit_pending',
        priority: 4,
        tone: 'neutral',
        label_nl: 'FIXTURE · 1 reservering wacht op aanbetaling',
        label_en: 'FIXTURE · 1 booking awaiting deposit',
        action_href: '/bookings',
        action_label_nl: 'Bekijk reservering',
        action_label_en: 'View booking',
      },
    ],
    bookings: [
      {
        id: 'fx-b-1',
        slot_time: iso(1),
        party_size: 4,
        status: 'confirmed',
        source: 'online',
        duration_minutes: 90,
        guest_note: null,
        attended_at: null,
        guest_name: 'Sample Guest · Merel',
        guest_phone: null,
        zone_name: 'Zaal',
        table_labels: ['7'],
      },
      {
        id: 'fx-b-2',
        slot_time: iso(2),
        party_size: 2,
        status: 'pending',
        source: 'online',
        duration_minutes: 90,
        guest_note: 'Sample · gluten-free requested',
        attended_at: null,
        guest_name: 'Sample Guest · Jan',
        guest_phone: null,
        zone_name: 'Terras',
        table_labels: ['12'],
      },
      {
        id: 'fx-b-3',
        slot_time: iso(3),
        party_size: 6,
        status: 'confirmed',
        source: 'phone',
        duration_minutes: 120,
        guest_note: null,
        attended_at: null,
        guest_name: 'Sample Guest · Family de Vries',
        guest_phone: null,
        zone_name: 'Zaal',
        table_labels: ['3', '4'],
      },
    ],
    orders: [
      {
        id: 'fx-o-1',
        order_ref: 'FX-1001',
        order_type: 'qr',
        status: 'preparing',
        payment_status: 'paid',
        total_cents: 3_450,
        pickup_time: null,
        created_at: iso(-0.2),
        table_id: 't-7',
        tab_id: null,
        guest_name: 'Sample',
        ready_notified_at: null,
      },
      {
        id: 'fx-o-2',
        order_ref: 'FX-1002',
        order_type: 'takeaway',
        status: 'ready',
        payment_status: 'paid',
        total_cents: 1_890,
        pickup_time: iso(0.3),
        created_at: iso(-0.5),
        table_id: null,
        tab_id: null,
        guest_name: 'Sample · Sofie',
        ready_notified_at: iso(-0.1),
      },
      {
        id: 'fx-o-3',
        order_ref: 'FX-1003',
        order_type: 'qr',
        status: 'served',
        payment_status: 'paid',
        total_cents: 6_720,
        pickup_time: null,
        created_at: iso(-1),
        table_id: 't-3',
        tab_id: 'tab-3',
        guest_name: null,
        ready_notified_at: iso(-0.7),
      },
    ],
  };
}
