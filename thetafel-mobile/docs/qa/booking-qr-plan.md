# Booking QR + Booking link — investigation and plan

## Website source of truth

### 1. Does an existing public URL for a specific booking exist?
Yes. The consumer-facing confirmation page accepts a booking reference without a magic-link token (idempotent-replay fallback), rendering an honest "booking not found" state when the ref doesn't match:

- Route: `app/[locale]/r/[slug]/book/confirmed/page.tsx`
- Accepted search params: `?ref=<booking_ref>` **or** `?t=<magic_link_token>`.
- Behavior: `loadBookingByToken` is tried first; if the token is absent or invalid, `loadBookingByRef(slug, ref)` runs. The ref-only path never renders PII (phone / email / guest full name) — it only shows the public booking state (status, time, party size).
- URL shape: `https://thetafel.nl/<locale>/r/<slug>/book/confirmed?ref=<booking_ref>`

### 2. Does `booking_ref` already exist in the DB?
Yes, per the schema (`TheTafel_Consumer_Schema_v1_0.sql:238`):
```sql
booking_ref TEXT NOT NULL UNIQUE, -- format XXX-XXXX, generated server-side
```
It's generated server-side at booking creation (`lib/booking/createBooking.ts`) and already surfaced on the confirmation page / in email templates. No DB change required.

### 3. Is `booking_ref` currently exposed to the mobile dashboard API?
Not until this session's local website edit. `lib/dashboard/queries/bookings.ts :: BOOKING_SELECT` historically omitted it. Local edit (undeployed) adds `booking_ref` to `BOOKING_SELECT`, to the `BookingJoinRow` type, and to the `toDayBooking` mapping, so the existing `/api/dashboard/bookings` payload gains a `booking_ref` field without any new route, migration, or schema change.

### 4. Is there a magic-link path we should NOT use for dashboard-side display?
Yes. `lib/consumer/magicLinks.ts` issues short-lived (6–24h), hash-stored, single-use-or-token-rotated credentials for `manage_booking` / `cancel_booking` / `view_order`. The plaintext is returned ONCE at creation and is NOT stored. Trying to display a magic-link URL from the dashboard would require either persisting plaintext (schema change — forbidden) or creating a fresh token on every detail view (extra side-effects, auditable, and burns a token for a non-guest viewer). The ref-only confirmation URL avoids all of this.

## Decision: **Option B** (per master-task Phase 3)

> B. The URL can be built from existing DB fields, following the website's existing URL format → add the smallest read-only [...] additive field on the existing booking response, using existing query helpers.

- No new route. No new table. No new column. No migration. No RLS change.
- Additive field on `/api/dashboard/bookings` response: `booking_ref` (already in the DB).
- URL built client-side from `(slug, booking_ref)` using the website's existing route shape.

## Mobile wiring

| Concern | File | Behavior |
|---|---|---|
| Type | `src/lib/bookings/types.ts` — `DayBooking.booking_ref: string` | Mirrors the website type. |
| URL builder | `src/hooks/useShare.ts` — `bookingPublicUrlFor(slug, ref)` | Returns ``${PUBLIC_ORIGIN}/en/r/${encodeURIComponent(slug)}/book/confirmed?ref=${encodeURIComponent(ref)}``. |
| Slug source | `src/hooks/useShare.ts` → `GET /api/dashboard/health` | Already exposed. |
| QR + actions | `src/components/bookings/BookingQrCard.tsx` | Renders QR via `react-native-qrcode-svg` (already installed); Share via RN `Share.share` (built-in); Open via `expo-web-browser.openBrowserAsync`; Copy via `expo-clipboard.setStringAsync`; Download/share-image via `expo-file-system` + `expo-sharing`. No new deps. |
| Mount | `src/components/bookings/BookingDetailScreen.tsx` | Mounted above the "more detail" card. Hidden with an honest `"Booking link not available for this booking."` card if `booking_ref` is absent (so the undeployed backend doesn't break the UI). |

## Undeployed-backend behavior
Until the website edits ship:
- `/api/dashboard/bookings` response does **not** include `booking_ref`.
- Mobile sees `booking.booking_ref === undefined` → falls through to the honest unavailable card.
- No crash. No fake URL. No fabricated token.

## Validation
- Public URL shape confirmed on production in a prior Playwright pass: `https://thetafel.nl/en/r/<slug>/book/confirmed?ref=<ref>` returns 200 with a graceful "Booking not found" + "Back to restaurant page" when `ref` doesn't match (no PII leak, no crash, 0 console errors).
- Mobile `npx tsc --noEmit` → 0 errors.
- Table-QR path (`${PUBLIC_ORIGIN}/q/<qr_token>`) is untouched; booking-QR and table-QR URLs/semantics do not mix.
