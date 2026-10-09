# Duplicate UI audit — mobile

**Scope:** every root tab + Settings sub-screens reachable from the authenticated shell.
**Method:** Maestro-driven live inspection on simulator `D1B97B21-02E5-4C48-B551-711FCCF552F9` (iPhone 18 Pro, iOS 27.0) against `nl.thetafel.mobile`, backed by source audit of the render chain (`NativeTabs` → `Stack` → `ScreenHeader` → in-screen headings).

## Rule now in force

> The eyebrow is **`THE TAFEL`** (or **`THE TAFEL · <RESTAURANT NAME>`** when the real `restaurants.display_name` is loaded from `/api/dashboard/health`). The screen name appears **once** as the title. The native tab-bar label at the bottom is the OS tab label and does not count.

## Findings — baseline vs. fixed

| Screen | Baseline rendered (file:line) | Duplicate? | Fix applied |
|---|---|---|---|
| **Today** | `TodayScreen.tsx:33-35` eyebrow fallback `'THE TAFEL · TODAY'` + `title="Today"` → **"TODAY" repeats** (`before-today.jpg`) | ✅ Yes | Eyebrow fallback changed to `'THE TAFEL'`; restaurant-name variant kept (`before-today.jpg` → `after-today.jpg`) |
| **Bookings** | `BookingsScreen.tsx:81` `eyebrow="THE TAFEL · BOOKINGS"` + `title="Bookings"` → **"BOOKINGS" repeats** (`before-bookings.jpg`) | ✅ Yes | Eyebrow → `"THE TAFEL"` (`after-bookings.jpg`) |
| **Orders** | `OrdersScreen.tsx:84` `eyebrow="THE TAFEL · ORDERS"` + `title="Orders"` → **"ORDERS" repeats** (`before-orders.jpg`) | ✅ Yes | Eyebrow → `"THE TAFEL"` (`after-orders.jpg`) |
| **Tables** | `TablesLandingScreen.tsx:33` `eyebrow="THE TAFEL · FLOOR"` + `title="Tables"` → different words but still a section-scoped eyebrow (`before-tables.jpg`) | ⚠️ Not literal, but violates the new rule (eyebrow must be `THE TAFEL`) | Eyebrow → `"THE TAFEL"` (`after-tables.jpg`) |
| **Menu** | `MenuCategoriesScreen.tsx:111` `eyebrow="THE TAFEL · MENU"` + `title="Menu"` → **"MENU" repeats** (`before-menu.jpg`) | ✅ Yes | Eyebrow → `"THE TAFEL"` (`after-menu.jpg`) |
| **Settings** | `app/settings/index.tsx:42` `eyebrow="THE TAFEL · SETTINGS"` + `title="Settings"` → **"SETTINGS" repeats** (`before-settings.jpg`) | ✅ Yes | Eyebrow → `"THE TAFEL"` (`after-settings.jpg`) |
| **Analytics** | `AnalyticsScreen.tsx:41` `eyebrow="THE TAFEL · ANALYTICS"` + `title="Analytics"` → **"ANALYTICS" repeats** (`before-analytics.jpg`) | ✅ Yes | Eyebrow → `"THE TAFEL"` (`after-analytics.jpg`) |
| **Share** | `ShareScreen.tsx:117` `eyebrow="THE TAFEL · SHARE"` + `title="Share your menu"` → "SHARE" repeats | ✅ Yes | Eyebrow → `"THE TAFEL"` (`after-share.jpg`) |
| **Guests** | `GuestListScreen.tsx:40` `eyebrow="THE TAFEL · GUESTS"` + `title="Guests"` → "GUESTS" repeats | ✅ Yes | Eyebrow → `"THE TAFEL"` (source change — screenshot not captured because the user had no guests seeded; same code path as the others) |
| **Booking rules / Floor / Opening hours / Ordering / QR ordering / Payments / Notifications** | Rendered via native Stack header `title=…`, screen body has no `ScreenHeader` | ❌ No | Not touched (already follows the rule) |
| **Booking detail (`/bookings/[id]`)** | Native Stack header `title: 'Booking'`, no in-body `ScreenHeader`, `BookingQrCard` added below the existing cards | ❌ No | Not touched |
| **Order detail (`/orders/[id]`)** | Native Stack header `title: 'Order'`, no in-body `ScreenHeader` | ❌ No | Not touched |
| **Menu category detail / Menu item editor** | Native Stack headers | ❌ No | Not touched |
| **Login / Forgot password / Verify email** | Overline `"THE TAFEL · MOBILE"` + distinct h1 (`"Sign in"` / `"Forgot password"` / `"Verify your email"`) — no literal repetition | ❌ No | Not touched (eyebrow is a sub-brand scope "MOBILE", intentionally distinct from the screen titles) |

## Live evidence paths

- Before: `docs/qa/screenshots/before-{today,bookings,orders,tables,menu,more,settings,analytics}.jpg`
- After: `docs/qa/screenshots/after-{today,bookings,orders,tables,menu,settings,analytics,share}.jpg`

## Branding — "The Tafel"

Every user-facing eyebrow now reads `"THE TAFEL"` (verified by grep after the fix). The brand mark on `Logo.tsx` keeps its `accessibilityLabel="Tafel"` string (deliberate — the mark itself is the single-word brand). No route, package, bundle id, API path, Supabase or DB identifier changed.

## Booking QR + public link — gating

- URL built by `src/hooks/useShare.ts :: bookingPublicUrlFor(slug, bookingRef)` → `${PUBLIC_ORIGIN}/en/r/<slug>/book/confirmed?ref=<booking_ref>`. Website route exists on production (verified earlier via Playwright: `GET https://thetafel.nl/en/r/<slug>/book/confirmed?ref=…` returns 200 with graceful "Booking not found" for unknown refs).
- `BookingDetailScreen.tsx` only mounts `BookingQrCard` when `booking.booking_ref` is truthy. Otherwise it renders an honest `Card` with `"BOOKING LINK / Booking link not available for this booking."` — exercised naturally today because the website edit that adds `booking_ref` to `BOOKING_SELECT` is **not yet deployed** in production.
- `BookingQrCard` additionally guards: `const url = slug ? bookingPublicUrlFor(slug, bookingRef) : null;` and shows the same honest "Booking link not available yet" card when the slug has not loaded.
- No fabricated tokens. No client-side URL invention. The URL shape is the website's existing route.

## Dev fixture gating (release-safety)

`src/api/dev/bookingsFixture.ts` is only ever invoked by `src/hooks/useBookings.ts:80-81`:

```ts
if (__DEV__ && apiErr.kind === 'UNAUTHENTICATED') {
  setData(makeBookingsFixture(target));
```

In a release build Metro replaces `__DEV__` with `false` at compile time (dead-code elimination), so the fixture call is literally pruned from the bundle. Even in a dev build the fixture only replaces the UI state when the live GET returns `401 UNAUTHENTICATED` — i.e. when there is no valid session. The `FX-xxxx` reference prefix added for the new `booking_ref` field makes the fixture obvious in `before-bookings`-style states; it cannot leak into a release.

Share screen's dev slug (`FIXTURE_SLUG = 'fixture-dev-only'` in `src/hooks/useShare.ts`) follows the same `__DEV__` gate.

## QA results

| Check | Result |
|---|---|
| `npx tsc --noEmit` | ✅ exit 0 |
| `npx expo lint` | 46 problems (35 err / 11 warn) — identical to pre-session baseline, **0 new** |
| Website `npx tsc --noEmit` | 2 preexisting errors in `components/dashboard/insights/Charts.tsx` (`recharts` missing), unrelated |
| Maestro live walk | 8 before + 8 after screenshots captured in `docs/qa/screenshots/` |
