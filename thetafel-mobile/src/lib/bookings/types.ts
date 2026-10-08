// Types mirrored from `thetafel-website-main/lib/dashboard/bookings/types.ts`
// (in-sync manually — kept intentionally close to the server contract so
// the mobile client can consume responses without a translation layer).
//
// The mobile client does NOT model `BookingDetailPayload`, `DeliveryInfo`,
// `HistoryEntry`, etc. — those depths require a backend endpoint that
// doesn't exist yet (Phase 6.1).

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'attended'
  | 'cancelled'
  | 'no_show';

export type BookingSource = 'online' | 'walk_in' | 'phone';

export type DepositState = 'none' | 'paid' | 'pending';

export type DayBooking = {
  id: string;
  /** Human-readable booking reference (format XXX-XXXX). Used to build the
   *  real public confirmation URL for the booking QR / shareable link. */
  booking_ref: string;
  slot_time: string;
  party_size: number;
  status: BookingStatus;
  source: BookingSource;
  duration_minutes: number;
  guest_note: string | null;
  attended_at: string | null;
  guest_name: string;
  guest_phone: string | null;
  guest_anonymised: boolean;
  zone_id: string | null;
  zone_name: string | null;
  table_labels: string[];
  table_ids: string[];
  deposit_state: DepositState;
  deposit_amount_cents: number | null;
  deposit_intent_status: string | null;
};

export type ServiceWindow = {
  scope: 'reservations' | 'takeaway' | 'qr' | 'all';
  tag_lunch: boolean;
  tag_dinner: boolean;
  tag_brunch: boolean;
  open_local: string;
  close_local: string;
  open_utc: string;
  close_utc: string;
};

export type ServiceGroupKey = 'brunch' | 'lunch' | 'dinner' | 'other';

export type BookingsDayPayload = {
  civilDate: string; // 'YYYY-MM-DD'
  windows: ServiceWindow[];
  bookings: DayBooking[];
};

// Filter chip keys — direct port from
// `thetafel-website-main/lib/dashboard/bookings/filters.ts`.
export type BookingFilterKey =
  | 'verwacht'
  | 'aangekomen'
  | 'geannuleerd'
  | 'no_show'
  | 'deposit_pending'
  | 'upcoming'
  | 'payment_failed';

export const BOOKING_FILTER_KEYS: readonly BookingFilterKey[] = [
  'verwacht',
  'aangekomen',
  'geannuleerd',
  'no_show',
  'deposit_pending',
  'upcoming',
  'payment_failed',
] as const;

// Presentation-side labels for both languages. UI defaults to English (per
// Phase 6 locale decision); the Dutch strings are here so the future locale
// switch is a one-line change.
export type FilterLabel = { nl: string; en: string };

export const BOOKING_FILTER_LABELS: Record<BookingFilterKey | 'all', FilterLabel> = {
  all: { nl: 'Alle', en: 'All' },
  verwacht: { nl: 'Verwacht', en: 'Expected' },
  aangekomen: { nl: 'Aangekomen', en: 'Arrived' },
  geannuleerd: { nl: 'Geannuleerd', en: 'Cancelled' },
  no_show: { nl: 'No-show', en: 'No-show' },
  deposit_pending: { nl: 'Aanbetaling open', en: 'Deposit pending' },
  upcoming: { nl: 'Komend', en: 'Upcoming' },
  payment_failed: { nl: 'Betaling mislukt', en: 'Payment failed' },
};

export const BOOKING_STATUS_LABELS: Record<BookingStatus, FilterLabel> = {
  pending: { nl: 'In afwachting', en: 'Pending' },
  confirmed: { nl: 'Bevestigd', en: 'Confirmed' },
  attended: { nl: 'Aangekomen', en: 'Seated' },
  cancelled: { nl: 'Geannuleerd', en: 'Cancelled' },
  no_show: { nl: 'No-show', en: 'No-show' },
};

export const BOOKING_SOURCE_LABELS: Record<BookingSource, FilterLabel> = {
  online: { nl: 'Online', en: 'Online' },
  walk_in: { nl: 'Walk-in', en: 'Walk-in' },
  phone: { nl: 'Telefoon', en: 'Phone' },
};
