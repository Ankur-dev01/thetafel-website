// ⚠ DEV-ONLY FIXTURE — NOT PRODUCTION DATA.
//
// Purpose: unblock Phase 6 development while the backend Bearer branch
// (commit e09dc85) is still un-deployed. Follows the same pattern as
// `src/api/dev/todayFixture.ts` — used ONLY when the live GET returns
// UNAUTHENTICATED, ONLY in __DEV__, and callers must render a visible
// DevFixtureBanner so the operator knows it's synthetic.
//
// Mutations are NOT stubbed. When the real endpoints return 401 the UI
// surfaces "Not connected to production yet." — nothing is faked.

import type { BookingsDayPayload, DayBooking, ServiceWindow } from '@/lib/bookings/types';

function localIso(date: string, hour: number, minute: number): string {
  // Build an ISO by treating the input as Amsterdam-local wall clock and
  // relying on the device's TZ to normalise. Good enough for a fixture.
  const d = new Date(`${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`);
  return d.toISOString();
}

export function makeBookingsFixture(civilDate: string): BookingsDayPayload {
  const windows: ServiceWindow[] = [
    {
      scope: 'reservations',
      tag_lunch: true,
      tag_dinner: false,
      tag_brunch: false,
      open_local: '11:30',
      close_local: '15:00',
      open_utc: localIso(civilDate, 11, 30),
      close_utc: localIso(civilDate, 15, 0),
    },
    {
      scope: 'reservations',
      tag_lunch: false,
      tag_dinner: true,
      tag_brunch: false,
      open_local: '17:00',
      close_local: '23:00',
      open_utc: localIso(civilDate, 17, 0),
      close_utc: localIso(civilDate, 23, 0),
    },
  ];

  const bookings: DayBooking[] = [
    fx({
      id: 'fx-b-l1',
      slot: localIso(civilDate, 12, 0),
      party: 2,
      status: 'confirmed',
      source: 'online',
      guest: 'FIXTURE · Merel Janssen',
      zone: 'Terras',
      tables: ['12'],
    }),
    fx({
      id: 'fx-b-l2',
      slot: localIso(civilDate, 12, 30),
      party: 4,
      status: 'pending',
      source: 'online',
      guest: 'FIXTURE · Jan de Boer',
      zone: 'Zaal',
      tables: ['3'],
      note: 'Sample · high chair requested',
      deposit_state: 'pending',
      deposit_amount_cents: 2000,
    }),
    fx({
      id: 'fx-b-l3',
      slot: localIso(civilDate, 13, 15),
      party: 3,
      status: 'attended',
      source: 'walk_in',
      guest: 'FIXTURE · Walk-in party of 3',
      zone: 'Zaal',
      tables: ['7'],
    }),
    fx({
      id: 'fx-b-d1',
      slot: localIso(civilDate, 18, 30),
      party: 6,
      status: 'confirmed',
      source: 'phone',
      guest: 'FIXTURE · Familie de Vries',
      zone: 'Zaal',
      tables: ['3', '4'],
      deposit_state: 'paid',
      deposit_amount_cents: 6000,
    }),
    fx({
      id: 'fx-b-d2',
      slot: localIso(civilDate, 19, 45),
      party: 2,
      status: 'confirmed',
      source: 'online',
      guest: 'FIXTURE · Sofie Bakker',
      zone: 'Terras',
      tables: ['15'],
    }),
    fx({
      id: 'fx-b-d3',
      slot: localIso(civilDate, 20, 0),
      party: 4,
      status: 'pending',
      source: 'online',
      guest: 'FIXTURE · Van Dijk',
      zone: 'Zaal',
      tables: ['8'],
    }),
    fx({
      id: 'fx-b-c1',
      slot: localIso(civilDate, 21, 30),
      party: 2,
      status: 'cancelled',
      source: 'online',
      guest: 'FIXTURE · Cancelled guest',
      zone: null,
      tables: [],
    }),
  ];

  return { civilDate, windows, bookings };
}

// ─── helper ────────────────────────────────────────────────────────────────
type FxIn = {
  id: string;
  slot: string;
  party: number;
  status: DayBooking['status'];
  source: DayBooking['source'];
  guest: string;
  zone: string | null;
  tables: string[];
  note?: string;
  deposit_state?: DayBooking['deposit_state'];
  deposit_amount_cents?: number;
};

function fx(input: FxIn): DayBooking {
  return {
    id: input.id,
    booking_ref: `FX-${input.id.slice(-4).toUpperCase()}`,
    slot_time: input.slot,
    party_size: input.party,
    status: input.status,
    source: input.source,
    duration_minutes: 90,
    guest_note: input.note ?? null,
    attended_at: input.status === 'attended' ? input.slot : null,
    guest_name: input.guest,
    guest_phone: null,
    guest_anonymised: false,
    zone_id: input.zone ? `zone-${input.zone.toLowerCase()}` : null,
    zone_name: input.zone,
    table_labels: input.tables,
    table_ids: input.tables.map((t) => `table-${t}`),
    deposit_state: input.deposit_state ?? 'none',
    deposit_amount_cents: input.deposit_amount_cents ?? null,
    deposit_intent_status: input.deposit_state === 'paid' ? 'paid' : null,
  };
}
