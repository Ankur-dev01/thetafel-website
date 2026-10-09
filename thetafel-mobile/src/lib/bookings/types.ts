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

/** Full deposit status per contract §5. The server returns this on the
 *  `deposit` object on bookings / booking detail / Today; older callers
 *  still read the thinner `deposit_state` + `deposit_amount_cents`
 *  fields. New code should prefer `DepositStatus` and the `deposit`
 *  object on the booking.
 *
 *  `paid`          — held, deducted from the bill at the till.
 *  `pending`       — payment not completed.
 *  `refunded`      — returned to the guest.
 *  `kept`          — restaurant keeps it (no-show / late guest cancel).
 *  `refund_failed` — cancellation went through but Mollie didn't refund;
 *                    offer the retry button when `me.can.deposit_refund`.
 *  `failed`        — the payment itself failed (gets its own chip,
 *                    distinct from `refund_failed`). */
export type DepositStatus =
  | 'paid'
  | 'pending'
  | 'refunded'
  | 'kept'
  | 'refund_failed'
  | 'failed';

export type DepositObject = {
  amount_cents: number;
  currency: 'EUR';
  status: DepositStatus;
  /** Non-null only while `status === 'paid'`. Shown on the booking card
   *  / detail / Today in the user's language. */
  line: { nl: string; en: string } | null;
} | null;

export type DayBooking = {
  id: string;
  /** Human-readable booking reference (format XXX-XXXX) used to build the
   *  public confirmation URL for the booking QR / shareable link.
   *
   *  Optional: contract 4c8b405 does not yet expose `booking_ref` on
   *  `GET /api/dashboard/bookings` or `GET /api/dashboard/bookings/{id}`
   *  (only on cancel / deposit-refund responses, walk-in create, and the
   *  guest history). The mobile UI renders the QR when this is present and
   *  falls back to "Booking link not available" when it is absent, so adding
   *  the field server-side is a drop-in. */
  booking_ref?: string;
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
  /** Rich deposit object per contract §5. Optional for backwards
   *  compatibility with the legacy `deposit_state` fields above; new UI
   *  prefers this when present. */
  deposit?: DepositObject;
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
