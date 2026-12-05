// Typed wrappers for the /api/dashboard/* endpoints.
// Type contracts mirror `thetafel-website-main/lib/dashboard/queries/today.ts`
// and `.../alerts/types.ts` — kept in-sync manually; no runtime imports from
// the website.

import { api } from './client';

// ─── Health ────────────────────────────────────────────────────────────────
export type HealthResponse = {
  ok: boolean;
  reason?: string;
  restaurant_id?: string;
  staff_role?: string | null;
  /** Public consumer slug — powers the Share screen's venue URL. */
  slug?: string | null;
  /** Which guest journeys are switched on (newer servers only). */
  services?: { reservations: boolean; takeaway: boolean };
};

export function getHealth() {
  return api.get<HealthResponse>('/api/dashboard/health');
}

// ─── Today · types ─────────────────────────────────────────────────────────
export type TodayBookingStatus = 'pending' | 'confirmed' | 'attended';
export type TodayBookingSource = 'online' | 'walk_in' | 'phone';

export type TodayBooking = {
  id: string;
  slot_time: string;
  party_size: number;
  status: TodayBookingStatus;
  source: TodayBookingSource;
  duration_minutes: number;
  guest_note: string | null;
  attended_at: string | null;
  guest_name: string;
  guest_phone: string | null;
  zone_name: string | null;
  table_labels: string[];
};

export type TodayOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export type TodayOrder = {
  id: string;
  order_ref: string;
  order_type: 'qr' | 'takeaway';
  status: TodayOrderStatus;
  payment_status: string;
  total_cents: number;
  pickup_time: string | null;
  created_at: string;
  table_id: string | null;
  tab_id: string | null;
  guest_name: string | null;
  ready_notified_at: string | null;
};

export type DashboardAlertId =
  | 'mollie_broken'
  | 'payments_failed_today'
  | 'orders_ready_stale'
  | 'tabs_open_long'
  | 'bookings_deposit_pending'
  | 'notifications_failed_today';

export type DashboardAlertTone = 'danger' | 'warning' | 'neutral';

export type DashboardAlert = {
  id: DashboardAlertId;
  priority: 1 | 2 | 3 | 4 | 5 | 6;
  tone: DashboardAlertTone;
  label_nl: string;
  label_en: string;
  action_href: string;
  action_label_nl: string;
  action_label_en: string;
  meta?: Record<string, string | number>;
};

export type TodayPayload = {
  alerts: DashboardAlert[];
  tiles: {
    bookings: { count: number; covers: number };
    orders: { count: number; revenue_cents: number };
    open_tabs: {
      count: number;
      total_cents: number;
      /** Open tabs, oldest first (APP-9; absent on an older server). */
      tabs?: { id: string; table_label: string | null; total_cents: number }[];
    };
    expected_guests: { covers: number };
  };
  bookings: TodayBooking[];
  orders: TodayOrder[];
  now_iso: string;
};

export function getToday() {
  return api.get<TodayPayload>('/api/dashboard/today');
}

// Legacy alias — the Phase 5A ApiProbeCard imports this loose type.
export type TodayResponse = TodayPayload;
