// Typed wrappers for the settings endpoints.
//
// Phase 12.2 (backend commit ea8e97d) added GET handlers to the five
// dashboard settings routes; this module now exposes both sides.
// Payloads and initial-data shapes are kept structurally identical to
// the backend's own validators/queries under
// thetafel-website-main/lib/dashboard/{settings,queries}, so the two
// stay in sync at compile time.

import { api } from './client';

// ── Mollie status (Payments settings, existing) ───────────────────────────
export type MollieStatusResponse = {
  mollie_status: string;
  has_organization: boolean;
  mollie_initiated_at: string | null;
  mollie_verified_at: string | null;
  can_continue: boolean;
};

export function getMollieStatus() {
  return api.get<MollieStatusResponse>('/api/v1/restaurants/mollie/status');
}

// ── Booking rules (D5.3) ──────────────────────────────────────────────────
export type BookingRulesPayload = {
  min_lead_time_minutes: number;
  max_party_size_online: number | null;
  booking_window_days: number;
  max_guests_per_slot: number | null;
  waitlist_enabled: boolean;
  guest_zone_choice_enabled: boolean;
  noshow_reminders_email_enabled: boolean;
  noshow_reminders_whatsapp_enabled: boolean;
  noshow_reconfirmation_enabled: boolean;
  noshow_prepaid_enabled: boolean;
  noshow_prepaid_amount_cents: number | null;
  noshow_prepaid_threshold: number | null;
  confirmation_template_nl: string;
  confirmation_template_en: string;
  booking_question_allergies: boolean;
  booking_question_occasion: boolean;
  booking_question_requests: boolean;
};

export type BookingRulesInitialData = {
  rules: BookingRulesPayload;
  isPremiumTier: boolean;
  mollieVerified: boolean;
  hasAdvancedPrepaidWindow: boolean;
};

export const MIN_LEAD_TIME_OPTIONS = [0, 30, 60, 120, 240, 1440] as const;
export const MAX_PARTY_SIZE_ONLINE_OPTIONS = [2, 4, 6, 8, 10, 12, 15, 20] as const;
export const BOOKING_WINDOW_OPTIONS = [7, 14, 30, 60, 90, 180, 365] as const;
export const PREPAID_THRESHOLD_OPTIONS = [1, 2, 4, 6, 8] as const;
export const MIN_PREPAID_AMOUNT_CENTS = 100;
export const MAX_TEMPLATE_LENGTH = 5000;
export const KNOWN_PLACEHOLDERS = ['naam', 'restaurant', 'datum', 'tijd', 'gasten', 'adres'] as const;

export function getBookingSettings() {
  return api.get<BookingRulesInitialData>('/api/dashboard/settings/booking');
}

export function saveBookingSettings(payload: BookingRulesPayload) {
  return api.post<{ ok: true }>('/api/dashboard/settings/booking', payload);
}

// ── Floor plan (D5.2) ─────────────────────────────────────────────────────
export type FloorZone = {
  id: string;
  name: string;
  displayOrder: number;
};

export type FloorTable = {
  id: string;
  zoneId: string;
  label: string;
  seats: number;
  isBookable: boolean;
  isQrEnabled: boolean;
  qrImagePath: string | null;
  qrToken: string | null;
};

export type FloorPlanInitialData = {
  zones: FloorZone[];
  tablesByZone: Record<string, FloorTable[]>;
  restaurantSlug: string;
};

export type FloorZonePatch = {
  id: string;
  name: string;
  display_order: number;
};

export type FloorTablePatch = {
  id: string | null;
  zone_id: string;
  label: string;
  seats: number;
  is_bookable: boolean;
  is_qr_enabled: boolean;
};

export type FloorSavePayload = {
  zones: FloorZonePatch[];
  tables: FloorTablePatch[];
  deletedTableIds: string[];
};

export type FloorSaveResult = {
  ok: true;
  ids: { added: string[]; updated: string[] };
};

export const MAX_ZONE_NAME_LENGTH = 60;
export const MAX_TABLE_LABEL_LENGTH = 50;
export const MIN_SEATS = 1;
export const MAX_SEATS = 30;

export function getFloorSettings() {
  return api.get<FloorPlanInitialData>('/api/dashboard/settings/floor');
}

export function saveFloorSettings(payload: FloorSavePayload) {
  return api.post<FloorSaveResult>('/api/dashboard/settings/floor', payload);
}

// ── Opening hours (D5.1) ──────────────────────────────────────────────────
export type ServiceScope = 'all' | 'reservations' | 'takeaway' | 'qr';
export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type DayConfig = {
  enabled: boolean;
  openTime: string;
  closeTime: string;
  tagBrunch: boolean;
  tagLunch: boolean;
  tagDinner: boolean;
};

export type HoursEditorInitialData = {
  hoursPerServiceOverride: boolean;
  days: Record<ServiceScope, Record<DayOfWeek, DayConfig>>;
  restaurantSlug: string;
};

export type AvailabilityRow = {
  day_of_week: DayOfWeek;
  service_scope: ServiceScope;
  open_time: string;
  close_time: string;
  closes_next_day: boolean;
  tag_brunch: boolean;
  tag_lunch: boolean;
  tag_dinner: boolean;
};

export type HoursSavePayload = {
  hoursPerServiceOverride: boolean;
  rows: AvailabilityRow[];
};

export const PER_SERVICE_SCOPES: readonly ServiceScope[] = ['reservations', 'takeaway', 'qr'];

export function getHoursSettings() {
  return api.get<HoursEditorInitialData>('/api/dashboard/settings/hours');
}

export function saveHoursSettings(payload: HoursSavePayload) {
  return api.post<{ ok: true }>('/api/dashboard/settings/hours', payload);
}

// ── Ordering (takeaway) (D5.4) ────────────────────────────────────────────
export type OrderingPayload = {
  takeaway_prep_time_minutes: number;
  takeaway_min_order_cents: number;
  takeaway_slot_interval_minutes: number;
  takeaway_accepting_orders: boolean;
  takeaway_item_notes_allowed: boolean;
  takeaway_scheduled_orders_allowed: boolean;
};

export type OrderingInitialData = {
  config: OrderingPayload;
  serviceTakeawayEnabled: boolean;
};

export const PREP_TIME_OPTIONS = [10, 15, 20, 25, 30, 45, 60] as const;
export const SLOT_INTERVAL_OPTIONS = [10, 15, 20, 30] as const;
export const MIN_ORDER_CENTS_MAX = 100_000;

export function getOrderingSettings() {
  return api.get<OrderingInitialData>('/api/dashboard/settings/ordering');
}

export function saveOrderingSettings(payload: OrderingPayload) {
  return api.post<{ ok: true }>('/api/dashboard/settings/ordering', payload);
}

// ── QR (D5.5) ─────────────────────────────────────────────────────────────
export type QrMenuLanguage = 'nl' | 'en' | 'nl_en';

export type QrSettingsPayload = {
  qr_auto_accept: boolean;
  qr_item_notes_enabled: boolean;
  qr_menu_language: string;
  qr_widget_accent_color: string;
  qr_pay_now_enabled: boolean;
  qr_pay_at_table_enabled: boolean;
};

export type QrSettingsInitialData = {
  config: QrSettingsPayload;
  serviceQrEnabled: boolean;
};

export const MENU_LANGUAGE_OPTIONS: readonly QrMenuLanguage[] = ['nl', 'en', 'nl_en'];
export const ACCENT_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function getQrSettings() {
  return api.get<QrSettingsInitialData>('/api/dashboard/settings/qr');
}

export function saveQrSettings(payload: QrSettingsPayload) {
  return api.post<{ ok: true }>('/api/dashboard/settings/qr', payload);
}
