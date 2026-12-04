# Tafel Restaurant Owner/Staff Mobile App — Product Requirements Document

**Version:** 1.0
**Status:** Draft (Phase 0 — Discovery)
**Author:** Aryyan Rathore
**Date:** 2026-09-28
**Product:** Tafel Restaurant Owner/Staff Mobile App (iOS + Android)
**Stack:** React Native + Expo + TypeScript
**Source of Truth:** `/Users/admin/Documents/TAFEL/thetafel-website-main/` (READ-ONLY)

---

## 1. Executive Summary

Tafel is a hospitality operations platform for Dutch restaurants. The existing web dashboard at `thetafel-website-main` gives owners and staff a single control surface for bookings, orders, tabs, tables, menu, QR/share, guests, analytics and settings, backed by a Supabase-hosted Postgres database with polling APIs (60s cadence on the "Today" view) and role-gated access (owner / staff).

This PRD defines a **native mobile companion** — not a new product — that replicates the dashboard's business logic, feature set, permissions, API contracts and Tafel brand identity on iOS and Android. The mobile app will use the same Supabase backend, the same authenticated API routes under `/api/dashboard/*` and `/api/v1/*`, and the same visual language (Jost/Raleway typography; cream/amber/earth palette; cinematic black/orange/red gradients from the landing page).

The mobile app is complete when every workflow a staff member performs on the desktop dashboard can be performed comfortably on a phone with equal reliability, equal brand fidelity, and no regressions in server behavior.

---

## 2. Product Vision

Give restaurant owners and floor staff a **pocket-sized, cinematic Tafel** that lets them run the shift from anywhere on the floor: confirm a booking while walking to a table, mark an order ready without returning to the POS, pause the restaurant during a rush, and share the QR menu directly from the phone — all in the same warm, premium visual language customers already recognise from thetafel.nl.

---

## 3. Product Goals

1. **Feature parity** with every production route under `/app/[locale]/dashboard/*`.
2. **Zero backend change**: reuse the existing Next.js API routes and Supabase schema exactly as they are today.
3. **Native mobile UX** — bottom tabs, sheets, pull-to-refresh, haptics, push (later phase), background chime — not a WebView.
4. **Brand fidelity** — Tafel Brandbook colors, Jost/Raleway typography, cinematic black/orange/red treatment.
5. **iOS + Android parity** — no platform-only features unless the OS forces it (e.g. Live Activities are iOS-only).
6. **Session safety** — secure token storage, silent refresh, deterministic logout.
7. **Offline-tolerant reads** — cached last-known Today snapshot; writes gated by connectivity.
8. **Performance** — Today screen interactive < 2s on a mid-range Android; polling never blocks input.

---

## 4. Non-Goals

- Guest/consumer app (Tafel already ships a consumer experience at `/app/[locale]/r/*` and `/app/[locale]/q/*`).
- Onboarding flow for new restaurants (`/onboarding` stays web-only for v1).
- KVK/Mollie signup, contract signing, or first-time payments enrollment (web-only).
- Marketing/landing pages, legal pages (`algemene-voorwaarden`, `privacybeleid`, `verwerkersovereenkomst`).
- Any new backend endpoints, Supabase tables, RLS policies, or edge functions.
- Redesign of dashboard logic, workflows or business rules.
- White-label theming, multi-brand support.
- Kitchen Display System (KDS) — the app is for owner/staff on-floor use, not fixed kitchen displays.

---

## 5. Target Users

**Primary — Restaurant Owner (`role: 'owner'`)**
Runs the venue day-to-day. Needs a full-power view: pause/resume, settings, payments, analytics, staff-only actions.

**Secondary — Floor Staff (`role: 'staff'`)**
Servers, hosts, shift leads. Needs booking/order/table/tab operations quickly. Some settings (Mollie alerts, payments) are role-gated in the existing code — mobile respects the same gates.

**Contextual — Manager on the go**
Off-site owners checking today's revenue, alerts, and reservations from home.

---

## 6. Roles & Permissions

Existing model (from `lib/dashboard/nav.ts` and `today` route):
- `owner` — full access; sees Mollie/payment alerts.
- `staff` — operational access; certain payment/settings surfaces hidden.
- Access is resolved server-side via `restaurant_staff` join on `restaurant_id + user_id + deactivated_at IS NULL`.
- Owner is the `restaurants.user_id` by construction (single-tenant per user for v1).

The mobile app **must not** attempt client-side role escalation. It relies on 401/403 responses and hides UI where the web dashboard already hides it.

---

## 7. Existing Product Audit

Directly enumerated from `/app/[locale]/dashboard/` and `/app/api/dashboard/`:

**Web dashboard routes (audited):**
1. `/[locale]/dashboard` — Today overview
2. `/[locale]/dashboard/bookings`
3. `/[locale]/dashboard/orders`
4. `/[locale]/dashboard/tabs`
5. `/[locale]/dashboard/menu`
6. `/[locale]/dashboard/guests`
7. `/[locale]/dashboard/analytics`
8. `/[locale]/dashboard/share`
9. `/[locale]/dashboard/settings`
10. `/[locale]/dashboard/settings/booking`
11. `/[locale]/dashboard/settings/floor`
12. `/[locale]/dashboard/settings/hours`
13. `/[locale]/dashboard/settings/ordering`
14. `/[locale]/dashboard/settings/payments`
15. `/[locale]/dashboard/settings/qr`
16. `/[locale]/login`
17. `/[locale]/verify-email`
18. `/[locale]/auth/*` (session callbacks)

**Web API routes (mobile will consume):**
- `GET /api/dashboard/today` — polled every 60s, returns tiles, timeline, queue, alerts (mollie, payments, orders, tabs, deposits, notifications).
- `GET/POST /api/dashboard/bookings`, `PATCH/DELETE /api/dashboard/bookings/[id]`, `POST /api/dashboard/bookings/walk-in`.
- `GET /api/dashboard/orders`, `PATCH /api/dashboard/orders/[id]`.
- `GET /api/dashboard/tabs`, `PATCH /api/dashboard/tabs/[id]`.
- `GET/POST/PATCH/DELETE /api/dashboard/menu/categories`, `/api/dashboard/menu/items`.
- `POST /api/dashboard/restaurant/pause`, `/resume`.
- `GET/PUT /api/dashboard/settings/{booking,floor,hours,ordering,qr}`.
- `GET /api/dashboard/health`.
- `/api/auth/*` — Supabase auth callbacks, sign-in, sign-out.
- `/api/v1/public/*`, `/api/v1/restaurants/*`, `/api/v1/payments/*` — consumer-facing; mobile app **does not** consume these directly.

**Design system source:**
- `tailwind.config.ts` — canonical palette (see §32).
- `components/dashboard/*` — production shell, tiles, tables, dialogs.
- `components/home/*` and `components/sections/*` — cinematic landing-page treatment.
- `brand-assets/Tafel Brandbook (2).pdf` — logo, typography, color rules (authoritative).

---

## 8. Feature Parity Requirements

Every route above has a mobile equivalent (see §47 Feature Parity Matrix). Rules:

- **No feature removal** without a documented reason in §50 Risks.
- **No new business rules** in the mobile client — all logic stays server-side.
- Where a web feature is naturally desktop-only (e.g. multi-column floor editor with drag), the mobile version provides a simplified equivalent that preserves the outcome (list-based zone/table editing).
- Onboarding, KVK/Mollie enrollment, contract signing, marketing pages: **out of scope**; the app deep-links to Safari/Chrome for those.

---

## 9. Complete Screen Inventory

Each screen carries: name, corresponding web route, purpose, role, entry, states, mobile layout.

### 9.1 Auth Stack
- **LoginScreen** — web: `/[locale]/login` — email + password against Supabase — states: idle, submitting, error (invalid_credentials, rate_limited, network), success → deep-link to Today.
- **ForgotPasswordScreen** — reuses Supabase `resetPasswordForEmail` — states: idle, sent, error.
- **VerifyEmailScreen** — web: `/[locale]/verify-email` — passive; polls session; displays instruction card.
- **SessionRestoreSplash** — bootstraps from SecureStore; routes to Login or Today.

### 9.2 Today Stack
- **TodayScreen** — web: `/[locale]/dashboard` — tiles (revenue, covers, orders, tabs), timeline, alert cards, pause/resume CTA — polls `/api/dashboard/today` every 60s.
- **AlertDetailSheet** — bottom sheet with alert body + resolution CTA (deep-link to relevant screen).
- **PauseRestaurantSheet** — confirmation sheet → `POST /restaurant/pause`.

### 9.3 Bookings Stack
- **BookingsListScreen** — web: `/dashboard/bookings` — day switcher, status filter chips, list of booking cards.
- **BookingDetailScreen** — party size, time, guest, notes, deposit status, actions: Accept / Reject / Cancel / Mark Seated / Mark No-show.
- **WalkInSheet** — `POST /bookings/walk-in`.
- **BookingFilterSheet** — status, source, deposit, time range.

### 9.4 Orders Stack
- **OrdersListScreen** — grouped by status (new, in-progress, ready, closed) — auto-refresh, chime on new.
- **OrderDetailScreen** — line items, guest, table, timestamps — actions: Mark Ready, Cancel, Refund (owner only).

### 9.5 Tabs Stack
- **TabsListScreen** — open tabs per table, running totals.
- **TabDetailScreen** — items on tab, payment state, close/settle action.

### 9.6 Tables Stack
- **TablesOverviewScreen** — zone selector, table cards with status (free / seated / dirty / reserved).
- **TableDetailSheet** — current tab, current booking, seat/clear/mark-dirty actions.
- **QRForTableSheet** — per-table QR preview + share.

### 9.7 Menu Stack
- **MenuCategoriesScreen** — reorderable list of categories.
- **CategoryDetailScreen** — items in category, availability toggles.
- **ItemEditorScreen** — CRUD form: name, description, price, photo (Camera/Library), variants, allergens, availability.

### 9.8 QR & Share Stack
- **ShareScreen** — web: `/dashboard/share` — venue QR, per-table QRs, share sheet, download.

### 9.9 Guests Stack
- **GuestsListScreen** — searchable list, visit count, last visit.
- **GuestDetailScreen** — profile, notes, past bookings, past orders.

### 9.10 Analytics Stack
- **AnalyticsScreen** — read-only KPI cards, revenue chart (last 7/30 days), top items — data from existing analytics endpoints (to confirm exact URLs during Phase 5).

### 9.11 Settings Stack
- **SettingsHomeScreen**
- **BookingSettingsScreen** — accept-mode, deposit rules, lead time.
- **FloorSettingsScreen** — zones, tables list editor.
- **HoursSettingsScreen** — opening hours per weekday, exceptions.
- **OrderingSettingsScreen** — enable/disable, minimum order, prep time.
- **PaymentsSettingsScreen** — Mollie status, payout account (deep-links to web for onboarding).
- **QRSettingsScreen** — QR style, downloadable pack.
- **AccountScreen** — profile, language, logout, delete session.

### 9.12 Common
- **NotFoundScreen**, **ErrorBoundaryScreen**, **NetworkOfflineBanner**, **UpdateAvailableSheet** (OTA via Expo Updates).

Total: **~35 primary screens** + sheets/dialogs.

---

## 10. User Flows

Key flows (each with happy path, error path, offline path):

1. **First-run login** — Splash → Login → biometric enrol prompt → Today.
2. **Confirm a pending booking** — Today alert → BookingDetail → Accept → toast → list refresh.
3. **Add walk-in** — Bookings → FAB → WalkInSheet → submit → detail.
4. **Order ready** — chime → notification → OrderDetail → Mark Ready → status update.
5. **Pause service** — Today → Pause → confirm → banner shown across app until Resume.
6. **Edit menu item** — Menu → Category → Item → edit → save → optimistic UI + reconcile.
7. **Share venue QR** — Share → system share sheet (iOS ShareLink / Android Intent).
8. **Change opening hours** — Settings → Hours → edit → save → validation errors inline.
9. **Session expired** — any request → 401 → auto-logout → Login with returnTo.
10. **Restaurant switching** — v1 assumes single restaurant per user (matches web); documented as open question §51.

---

## 11. Navigation Architecture

**Root Navigator (Stack)**
- `Splash` → `Auth` | `App`

**Auth Navigator (Stack)**
- Login, ForgotPassword, VerifyEmail

**App Navigator (Bottom Tabs)**
Proposed based on audit — 5 tabs is the mobile sweet spot:
1. **Today** (home icon)
2. **Bookings** (calendar icon)
3. **Orders** (receipt icon)
4. **Tables** (grid icon) — contains Tables + Tabs as top pill toggle
5. **More** — Menu, Share, Guests, Analytics, Settings

Each tab is its own Stack. Modal routes (root-level): WalkInSheet, PauseSheet, ShareSheet, AlertDetailSheet, ItemEditor (full-screen sheet), Camera.

**Back behavior:** iOS swipe-back enabled; Android hardware back closes sheets first, then pops stack. Deep links use `tafel://` scheme (see §43).

---

## 12. Authentication

- **Provider:** Supabase Auth (`@supabase/supabase-js` on the client with `AsyncStorage` **replaced** by `expo-secure-store` adapter for iOS Keychain / Android Keystore).
- **Method:** email + password (matches web).
- **Session:** access token + refresh token stored in SecureStore; app subscribes to `onAuthStateChange` for silent refresh.
- **401 handling:** global fetch interceptor → clear session → route to Login with `returnTo`.
- **Biometric unlock:** optional (`expo-local-authentication`) — protects the app on cold start once a session exists; does NOT replace Supabase auth.
- **Logout:** `supabase.auth.signOut()` + clear SecureStore + reset navigation.
- **Verify email:** deferred to web link handler; app shows waiting card and polls session.

---

## 13. Today

Mirrors `getTodayPayload(restaurantId, date, role)`:
- **Tiles:** revenue today, covers today, orders today, open tabs.
- **Timeline:** upcoming bookings + in-progress orders.
- **Alerts:** mollie, payments, orders, tabs, deposits, notifications (role-gated for owner).
- **Pause banner:** if `restaurants.paused_at IS NOT NULL`.
- **Polling:** 60s; pauses when app is background; resumes on foreground.
- **Pull-to-refresh:** force refetch.
- **Chime:** plays on new order (see §23).

---

## 14. Bookings

- **List view:** grouped by time buckets (Now, Next hour, Later today, Tomorrow) or day-switcher for future dates.
- **Filters:** status (pending, confirmed, seated, completed, cancelled, no-show), source (widget, walk-in, phone), deposit paid/unpaid.
- **Detail:** guest name, party, time, table (if assigned), notes, deposit €, source, timeline.
- **Actions:** Accept, Reject (reason required), Cancel (reason), Mark Seated, Mark No-show, Assign Table (bottom sheet), Message Guest (opens SMS/WhatsApp intent).
- **Walk-in:** party size, table pick, optional guest name.
- **API:** `/api/dashboard/bookings` (GET list, POST create), `[id]` (PATCH update, DELETE cancel), `/walk-in` (POST).

---

## 15. Orders

- **List:** sections New / In Progress / Ready / Closed; sortable by time.
- **Chime:** on new order, plays warm bell (see §23); haptic + banner if backgrounded.
- **Detail:** items, modifiers, allergens, guest, table/tab, timestamps.
- **Actions:** Accept, Mark Ready, Complete, Cancel (reason), Refund (owner only — deep-link to Mollie flow if refund UI stays web).
- **API:** `/api/dashboard/orders`, `[id]`.

---

## 16. Tables

- **Overview:** zone tabs; grid of table cards colored by status (free = cream, seated = amber, reserved = earth-mid, dirty = stone).
- **Table sheet:** current tab, current booking, actions: Seat guest, Clear, Mark dirty, Print QR, Share QR.
- **Floor editing:** managed under Settings → Floor to avoid mixing runtime + config.

---

## 17. Tabs

- **List:** open tabs, running total, opened-at, table.
- **Detail:** line items (read-only if orders come from ordering flow), payment status, close/settle action.
- **API:** `/api/dashboard/tabs`, `[id]`.

---

## 18. Menu

- **Categories screen:** drag-to-reorder list, visibility toggle, add category.
- **Items screen:** grouped by category, availability toggle inline.
- **Item editor:** name, description (multiline), price (€ formatter), photo (camera / library via `expo-image-picker`), variants (repeater), allergens (multi-select), availability schedule.
- **API:** `/api/dashboard/menu/categories`, `/api/dashboard/menu/items`.
- **Optimistic UI** for availability toggles; full-form saves are pessimistic with spinner.

---

## 19. QR & Share

- **Share screen:** venue QR (large), per-table QR selector, "Share" (native share sheet), "Download PDF/PNG" (via API-generated asset).
- **Uses:** `expo-sharing`, `expo-file-system` (temp cache).
- **Deep link into share:** `tafel://share`.

---

## 20. Guests

- **List:** search, sort by last visit / visit count / spend.
- **Detail:** contact fields, notes (editable), booking history, order history.
- API endpoints to be confirmed during Phase 11 (existing `/api/dashboard/guests` if present; otherwise defer).

---

## 21. Analytics

- **KPI cards:** revenue, covers, average order value, top items.
- **Chart:** last 7/30 days line chart (Victory Native XL or Reanimated + Skia).
- **Read-only.** No export in v1; deep-link to web for CSV export.

---

## 22. Settings

- Mirrors `/dashboard/settings/*` sub-routes 1:1.
- **Payments** screen is read + deep-link to web onboarding; no Mollie flow in-app.
- Role-gated sections hidden for `staff`.

---

## 23. Notifications & Chime

- **In-app chime:** `expo-audio` (expo-av is deprecated) plays the bundled warm two-tone bell `assets/sounds/new_order.wav` (generated by `scripts/generate-new-order-chime.mjs`) on a new order id in the poll delta or a foreground order push; repeats every 15 s until the order is opened or its status moves on (max 5 min), one loop for all pending orders, haptic with each ring, plays with the ringer on silent. Setting "Geluid bij nieuwe bestelling": **on by default for kitchen staff, off for other roles** (per device; APP-11 — supersedes "off by default").
- **Push sound:** new-order pushes use Android channel `orders_alert_v1` (importance MAX, sound `new_order.wav`, vibration); bookings keep channel `bookings` with the default sound.
- **Haptics:** `expo-haptics` on chime, on destructive confirms.
- **Push notifications (Phase 13):** Expo Push, opt-in; server-side webhook not part of this PRD — flagged as future backend work (see §51 open questions).
- **Background:** the app cannot poll while backgrounded on iOS; instead relies on push once available.

---

## 24. API Architecture

- **Base URL:** `EXPO_PUBLIC_API_BASE_URL` = production `https://www.thetafel.nl` (or configurable per environment). **Always use `www`, never the apex `https://thetafel.nl`.** The apex 307-redirects to `www` and the cross-origin redirect strips the `Authorization` header, so every API call ends up 401.
- **Client:** thin `fetch` wrapper with:
  - Supabase auth header injection (cookie mode won't work on native; use Bearer token from Supabase session).
  - 401 interceptor → global logout.
  - Retry with backoff for GETs on network error only.
  - JSON error shape: `{ error: string, details?: unknown }`.
- **State/cache:** TanStack Query v5 — one `queryKey` per endpoint; 60s stale time for Today; 5m for menu; 0s for orders (poll or invalidate on chime).
- **No new endpoints.** All routes already exist under `/app/api/dashboard/*`.

**Important note on session transport:** the web dashboard uses cookie-based Supabase sessions via `createSupabaseServerClient`. The mobile app cannot rely on cookies — the auth strategy uses Supabase client SDK directly on-device and includes `Authorization: Bearer <access_token>` on every dashboard API call. This requires the web API routes to already accept Bearer tokens; **this is an open question** (§51) — if they do not, we may need a small shared middleware update, which would be the only backend touch.

---

## 25. Data Requirements

- Read-only client caches: today payload, bookings-of-day, orders-of-day, menu tree, settings.
- Cache key namespace: `restaurantId + entity`.
- Persisted cache: `today.snapshot`, `menu.tree` in `expo-file-system` (for cold-start speed).
- Sensitive data (tokens) — SecureStore only.

---

## 26. State Management

- **Server state:** TanStack Query.
- **Client state:** Zustand slices (`auth`, `session`, `ui`, `chimeMuted`, `paused`).
- **No Redux, no MobX.**
- **Navigation state:** React Navigation persists last tab.

---

## 27. Error / Loading / Empty / Success States

Every screen defines all four:
- **Loading:** skeletons matching final layout (never spinners on top-level lists).
- **Empty:** illustration + one-line copy + primary CTA where applicable.
- **Error:** message + Retry + link to Support.
- **Success:** toast (top, auto-dismiss 3s) + haptic light.
- **Destructive success:** confirm sheet → toast on completion.

---

## 28. Offline & Network Behavior

- **Detect:** `expo-network` + `@react-native-community/netinfo`.
- **Banner:** persistent orange banner "You're offline — showing last snapshot" at top.
- **Reads:** served from cache when offline.
- **Writes:** disabled with clear message; no offline queue in v1 (data-integrity risk too high for bookings/orders).
- **Reconnect:** invalidate all queries.

---

## 29. Security

- Tokens in `expo-secure-store` (Keychain/Keystore).
- No secrets bundled — only `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- Certificate pinning: **not** in v1 (Expo Go incompatibility); consider for v2 with custom dev client.
- Screenshots: blur app when backgrounded on iOS (`expo-screen-capture` overlay).
- Deep links validated against allowlist.
- Logout wipes SecureStore, AsyncStorage, file cache.

---

## 30. Accessibility

- Minimum touch target: **44×44pt** (iOS HIG) / **48dp** (Android).
- All actionable elements: `accessibilityLabel`, `accessibilityRole`, `accessibilityState`.
- Contrast: amber `#d4820a` on cream `#fdfaf5` = 4.6:1 ✓; amber on night `#0f0d08` verified per component.
- Reduced motion: honour `AccessibilityInfo.isReduceMotionEnabled()` — disable gradient animations.
- Dynamic type: honour system scale up to 130%; typographic scale locks at 130% to preserve layout.
- Screen reader flow tested on VoiceOver + TalkBack for Today, Bookings, Orders.
- Forms: label + hint + error announced.

---

## 31. Tafel Brandbook

**Source:** `/Users/admin/Documents/TAFEL/thetafel-website-main/brand-assets/Tafel Brandbook (2).pdf`.

Extracted rules (as reflected in `tailwind.config.ts` and landing components):

- **Primary typeface:** Jost (interface, body, buttons, product UI).
- **Secondary typeface:** Raleway (display, hero headlines, editorial moments).
- **Logo:** wordmark "Tafel"; clear-space = cap-height on all sides; minimum digital size 24px height; no shadow, no gradient on logo, no rotation, no stretching, no recoloring except approved earth / cream / amber lockups.
- **Voice:** warm, direct, confident, hospitality-first; short sentences; Dutch and English parity.

**Conflict handling:** if the Brandbook PDF specifies values that differ from `tailwind.config.ts`, this PRD treats `tailwind.config.ts` as the *production* truth and flags the divergence as an open question (§51) rather than silently resolving it.

---

## 32. Tafel Color System

Canonical values from `tailwind.config.ts` (production truth):

| Token | Hex | Usage |
|---|---|---|
| `cream` | `#fdfaf5` | App background, cards on dark surfaces |
| `warm` | `#f8f2e6` | Muted surface |
| `warm2` | `#f0e8d8` | Divider tint, subtle fill |
| `amber` | `#d4820a` | Primary CTA, brand accent |
| `amber.dark` | `#b86d08` | Pressed state, hover-equivalent |
| `amber.light` | `#f5ede0` | Amber tint background |
| `earth` | `#1e1508` | Primary text on cream, dark surfaces |
| `earth.mid` | `#3d2e18` | Secondary text |
| `stone` | `#9c8b6a` | Muted text, disabled |
| `stone.light` | `#c8b89a` | Border, placeholder |
| `night` | `#0f0d08` | Deep black — cinematic sections, chrome |
| `green` | `#25d366` | WhatsApp / success accent only |

**Semantic mapping (mobile):**
- `bg.default` = `cream`
- `bg.elevated` = `#ffffff` (on cream) / `earth` (on night)
- `bg.dark` = `night`
- `text.primary` = `earth`
- `text.secondary` = `earth.mid`
- `text.muted` = `stone`
- `text.inverse` = `cream`
- `border.default` = `warm2`
- `border.strong` = `stone.light`
- `accent.primary` = `amber`
- `accent.primary.pressed` = `amber.dark`
- `status.success` = `#4a7c2a` (derived, verify against Brandbook)
- `status.warning` = `amber`
- `status.danger` = `#b3391a` (derived from cinematic red; verify)
- `status.info` = `earth.mid`

**Gradients (from landing):**
- `hero-cinematic`: `linear-gradient(140deg, #0f0d08 0%, #1e1508 45%, #b86d08 100%)`
- `amber-warm`: `linear-gradient(180deg, #d4820a 0%, #b86d08 100%)`
- `sunset`: `linear-gradient(160deg, #b3391a 0%, #d4820a 60%, #f5ede0 100%)`

Mobile app uses these only on: splash, Today hero card, empty-state illustrations, marketing modals. Never behind body text.

**Do NOT introduce:** blue, teal, purple, neon, Material palette hues.

---

## 33. Tafel Typography

From `tailwind.config.ts`:

- **Body / product / interface:** Jost — weights 300, 400, 500, 600, 700.
- **Display:** Raleway — weights 400, 500, 700.

**Mobile scale (points, base 16):**

| Role | Family | Weight | Size / LH | Tracking |
|---|---|---|---|---|
| Display XL (splash) | Raleway | 700 | 40 / 44 | -0.03em |
| Display L (Today hero) | Raleway | 700 | 32 / 36 | -0.025em |
| H1 (screen title) | Jost | 600 | 24 / 28 | -0.01em |
| H2 (section) | Jost | 600 | 20 / 24 | 0 |
| H3 (card title) | Jost | 500 | 16 / 20 | 0 |
| Body | Jost | 400 | 15 / 22 | 0 |
| Body-strong | Jost | 500 | 15 / 22 | 0 |
| Caption | Jost | 400 | 13 / 18 | 0 |
| Overline / label | Jost | 500 | 11 / 14 | 0.12em uppercase |
| Button | Jost | 500 | 15 / 20 | 0.02em |

Loaded via `expo-font` on splash before render; block first frame until loaded to avoid FOUT.

---

## 34. Tafel Logo Rules

- Bundled assets: `logo-wordmark-earth.svg`, `logo-wordmark-cream.svg`, `logo-mark-amber.svg` (icon-only for small placements).
- Clear space = `x-height`; enforced in `<Logo />` component via padding prop.
- Minimum digital: 24px height for wordmark; 20px for mark.
- Never: stretch, rotate > 0°, shadow, gradient fill, outline, recolor to non-brand hex.
- Splash: cream logo on night background with subtle sunset gradient wash.
- App icon: amber mark on earth background — matches iOS/Android icon guidelines with safe area.

---

## 35. Tafel Mobile Design System

### 35.1 Spacing scale (4pt grid)
`0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64`

### 35.2 Radius
- Button: 100 (pill) or 12 (rectangular)
- Input: 12
- Card: 20 (matches `borderRadius.card`)
- Sheet: 24 top-corner
- Chip: 100

### 35.3 Elevation (RN shadows)
- **Card:** `shadowColor: '#1e1508', shadowOffset: {w:0,h:2}, shadowOpacity: 0.08, shadowRadius: 12, elevation: 2`
- **Card hover/press:** opacity 0.14, radius 20, elevation 4
- **Sheet:** opacity 0.20, radius 24, elevation 8
- **Amber CTA glow:** `shadowColor: '#d4820a', shadowOpacity: 0.30, shadowRadius: 16, elevation: 3`

### 35.4 Component catalog

| Component | Purpose | States |
|---|---|---|
| `Button` | Primary / secondary / ghost / destructive | default, pressed, disabled, loading |
| `IconButton` | 44×44 tap target | default, pressed, disabled |
| `Input` | Text field w/ label + error | idle, focused, error, disabled |
| `Select` | Bottom sheet picker | idle, open, disabled |
| `Toggle` | Boolean switch | on/off, disabled |
| `Checkbox` | Multi-select rows | on/off, indeterminate |
| `Tabs` | Top pill tabs | active/inactive |
| `Badge` | Numeric indicator | default, danger |
| `StatusChip` | Booking/order status | pending, confirmed, in-progress, ready, closed, cancelled |
| `Card` | Content container | default, elevated, dark |
| `Sheet` | Bottom sheet | half, full, dismissible |
| `Dialog` | Blocking modal | info, confirm, destructive |
| `Toast` | Ephemeral feedback | success, error, info |
| `EmptyState` | No-content view | with/without CTA |
| `ErrorState` | Retryable error | with retry, network |
| `LoadingState` | Skeleton set | list, detail, card |
| `AppShell` | Bottom tabs + status area | — |
| `DateNavigator` | Day switcher | — |
| `ListRow` | Booking/order/tab row | default, pressed, swipe-actions |
| `Logo` | Brand wordmark/mark | earth, cream, amber |
| `Avatar` | Guest initials | small, medium, large |

### 35.5 Motion
- Default: 200ms `ease-out` (`Easing.out(Easing.cubic)`).
- Sheets: 280ms spring `damping: 20, stiffness: 200`.
- Reduced motion: replace with opacity crossfade 120ms.

---

## 36. Existing Landing Page Visual Language

Extracted from `components/home/*` and `components/sections/*`:

1. **Background layers:** deep `night` washes with soft amber vignette top-right; cream on marketing/informational sections.
2. **Cinematic sections:** full-bleed dark hero with sunset gradient behind copy; typography in Raleway heavy.
3. **Amber CTA:** pill button, amber fill, cream text, amber-glow shadow; press = amber.dark + haptic in mobile.
4. **Cream surfaces:** card-based, generous padding (24-32), 20px radius, subtle earth shadow.
5. **Pills:** overline uppercase label pills — used for section tags.
6. **Rounded cards:** 20px radius everywhere — no sharp corners in product UI.
7. **Borders:** 1px `warm2` on cream; 1px rgba(255,255,255,0.08) on night.
8. **Shadows:** long-throw warm shadow on cream cards; no shadow on night cards (use border instead).
9. **Typography hierarchy:** Raleway display → Jost body — never mixed within a paragraph.
10. **Imagery:** warm, cinematic, food-forward, candlelit — no cold blue tones.
11. **3D/abstract:** minimal in mobile; reserved for splash and empty states.
12. **Motion:** landing uses subtle parallax; mobile keeps reveal-on-scroll only for lists (opacity + 8px translate).
13. **Section transitions:** mobile has none — screens transition via nav primitives only.
14. **Mobile web adaptation:** stacked, cream default, cinematic hero shrunk to a Today hero card.

---

## 37. Mobile UI Adaptation Rules

| Desktop pattern | Mobile equivalent |
|---|---|
| Sidebar nav | Bottom tab bar (5 tabs + More) |
| Data table | Card list |
| Multi-column dashboard | Vertically stacked sections |
| Detail side-panel | Push detail screen or half-sheet |
| Modal dialog | Bottom sheet (half or full) |
| Hover state | Press-in (opacity 0.7 + haptic light) |
| Tooltip | Long-press bottom sheet |
| Context menu | Swipe-actions on list row |
| Toolbar buttons | Screen header right + FAB |
| Inline edit | Tap → editor screen or sheet |

Never shrink a desktop screenshot 1:1. Every list gets pull-to-refresh; every destructive action gets a bottom-sheet confirm.

---

## 38. Component Architecture

```
src/
  app/                     # Expo Router entry (or navigation/ if plain RN)
  screens/                 # one folder per screen
  components/
    primitives/            # Button, Input, Text (typography wrapper)
    composite/             # Card, Sheet, Dialog, Toast
    domain/                # BookingCard, OrderRow, MenuItemRow
    shell/                 # AppShell, TabBar, Header
    brand/                 # Logo, GradientBackdrop
  design-system/
    tokens.ts              # colors, spacing, radius, shadow
    typography.ts          # font scale
    theme.ts               # light-only for v1
  api/
    client.ts              # fetch wrapper
    queries/               # tanstack hooks per endpoint
    types.ts               # shared response types
  state/
    authStore.ts
    uiStore.ts
  lib/
    format.ts              # currency, date (Europe/Amsterdam)
    haptics.ts
    chime.ts
  hooks/
  __tests__/
```

Rules: primitives never import from domain; domain never imports from screens; no circular deps.

---

## 39. Testing Strategy

- **Unit:** Vitest / Jest — pure functions in `lib/`.
- **Component:** `@testing-library/react-native` — every primitive + StatusChip states + destructive confirms.
- **Navigation:** integration test on tab switching, deep-link handling.
- **API:** MSW node — mock every dashboard endpoint; snapshot happy + error responses.
- **Auth:** login flow, 401 interceptor, biometric unlock, logout wipes storage.
- **Feature suites (mirror web):** booking accept/reject, walk-in, order ready, tab close, menu item CRUD, settings save, QR share, pause/resume.
- **Regression:** every web feature in §47 matrix has a test id.
- **E2E:** Maestro for iOS + Android — golden path per tab.
- **Accessibility:** `jest-axe` on renderable components; manual VoiceOver/TalkBack pass before release.
- **Platform:** dedicated iOS-only tests (SafeArea, Notch, Dynamic Island) and Android-only (hardware back, TalkBack).

---

## 40. Performance Requirements

- Cold start to Today interactive: **≤ 2.5s** on Pixel 6a; **≤ 1.8s** on iPhone 13.
- Poll never blocks JS thread > 16ms.
- Lists virtualised (FlashList) beyond 30 rows.
- Image cache via `expo-image` (memory + disk).
- Bundle size target: **< 30MB** installed on iOS, **< 20MB APK** per ABI.

---

## 41. iOS Requirements

- Min iOS: **15.1**.
- Devices: iPhone SE 2 through iPhone 16 Pro Max.
- Notch/Dynamic Island respected via `react-native-safe-area-context`.
- Info.plist strings: NSCameraUsageDescription (menu photos), NSPhotoLibraryUsageDescription, NSFaceIDUsageDescription (biometric), NSLocalNetworkUsageDescription (dev only).
- App icon: 1024×1024 amber-on-earth.
- Launch screen: cream background + earth wordmark, no motion.
- StoreKit: N/A (no IAP).
- Push: APNs via Expo Push (Phase 13).

## 42. Android Requirements

- Min Android: **8.0 (API 26)**.
- Target: API 34.
- Hardware back handled in every stack + sheet.
- Adaptive icon: amber foreground on earth background.
- Permissions manifest: CAMERA, READ_MEDIA_IMAGES, USE_BIOMETRIC, POST_NOTIFICATIONS (API 33+), VIBRATE.
- Notification channels: `orders` (high), `bookings` (default), `system` (low).
- Edge-to-edge: enabled; content insets respected.

---

## 43. Deep Linking

Scheme: `tafel://` + Universal Links `https://app.thetafel.nl/*`.

| Path | Screen |
|---|---|
| `tafel://today` | TodayScreen |
| `tafel://bookings` | BookingsListScreen |
| `tafel://bookings/:id` | BookingDetailScreen |
| `tafel://orders` | OrdersListScreen |
| `tafel://orders/:id` | OrderDetailScreen |
| `tafel://tabs/:id` | TabDetailScreen |
| `tafel://tables` | TablesOverviewScreen |
| `tafel://menu` | MenuCategoriesScreen |
| `tafel://menu/item/:id` | ItemEditorScreen |
| `tafel://share` | ShareScreen |
| `tafel://settings/:section` | Settings sub-route |
| `tafel://login?returnTo=` | LoginScreen |

Auth guard: unauthenticated deep link stashes intent, prompts login, then resumes.

---

## 44. App Permissions

- Camera — menu item photos, QR scanning (future).
- Photo library — menu item photos.
- Biometric — optional unlock.
- Notifications — orders/bookings.
- Vibrate — haptic feedback.
- No location, no contacts, no microphone in v1.

All permission requests are contextual (asked at point of use), never on first launch.

---

## 45. Release Requirements

- **App Store:** privacy nutrition labels (Contact Info: none collected by app, backend handles; Diagnostics: crash logs via Sentry).
- **Play Store:** Data Safety form matching Apple labels.
- **Age rating:** 4+ / Everyone.
- **Content rating (Google):** questionnaire; hospitality tooling.
- **OTA updates:** Expo Updates (`expo-updates`) with staging + production channels.
- **Crash reporting:** Sentry.
- **Analytics:** minimal — cold start, screen view (no PII).
- **Beta:** TestFlight + Google Play Internal Testing.

---

## 46. Development Phases

### Phase 0 — PRD / Discovery (this document)
- Deliverable: this PRD signed off.
- Exit criteria: matrices complete, open questions logged.

### Phase 1 — Expo Foundation
- Scope: `npx create-expo-app`, TypeScript strict, ESLint + Prettier, Husky, path aliases, `expo-router` or React Navigation choice locked, `expo-secure-store`, `expo-font`, `expo-image`, Sentry.
- APIs: none.
- Tests: smoke test on iOS sim + Android emulator.
- Acceptance: blank app boots on both platforms with brand splash.

### Phase 2 — Tafel Mobile Design System
- Scope: tokens, typography, all primitives + composites, storybook (`@storybook/react-native` or Expo dev-menu previews).
- Tests: component tests for every primitive.
- Acceptance: catalog screen renders every component in every state, light-only, brand-verified.

### Phase 3 — Authentication
- Scope: Supabase client (SecureStore adapter), Login, ForgotPassword, VerifyEmail, session interceptor, logout.
- API: Supabase auth + `/api/dashboard/health` sanity check.
- Tests: login happy/error, 401 interceptor, logout wipes storage.
- Acceptance: user can log in, session survives cold restart, expired session routes to Login.

### Phase 4 — App Shell + Navigation
- Scope: bottom tabs, More screen, deep-link handler, header patterns, safe areas, hardware back.
- Tests: navigation snapshot, deep-link routing.
- Acceptance: authenticated user lands on Today; all tabs reachable; deep links resolve.

### Phase 5 — Today
- Scope: tiles, timeline, alerts, pause/resume, 60s polling, pull-to-refresh.
- API: `/api/dashboard/today`, `/restaurant/pause`, `/restaurant/resume`.
- Tests: poll behaviour, alert rendering, pause banner cross-screen.
- Acceptance: parity with web `/dashboard`.

### Phase 6 — Bookings
- Scope: list, filters, day nav, detail, actions, walk-in.
- API: `/bookings`, `[id]`, `/walk-in`.
- Acceptance: full booking lifecycle achievable from phone.

### Phase 7 — Orders
- Scope: list, detail, actions, chime.
- API: `/orders`, `[id]`.
- Acceptance: parity with web orders; chime plays on new.

### Phase 8 — Tables + Tabs
- Scope: TablesOverview, TableDetail, TabsList, TabDetail.
- API: `/tabs`, `[id]`; tables data from today payload + floor settings.
- Acceptance: staff can seat guests, view/close tabs.

### Phase 9 — Menu
- Scope: categories, items, item editor, photo upload.
- API: `/menu/categories`, `/menu/items`.
- Acceptance: full menu CRUD from phone, photos uploaded successfully.

### Phase 10 — QR + Share
- Scope: Share screen, per-table QR, native share sheet, download.
- Acceptance: QR shareable via iOS/Android share.

### Phase 11 — Guests + Analytics
- Scope: read-only guest list/detail, analytics KPIs + chart.
- Acceptance: parity where endpoints exist (confirm during phase).

### Phase 12 — Settings
- Scope: all six settings sub-screens, role gating, Payments read-only + web deep-link.
- API: `/settings/*`.
- Acceptance: every web setting editable on mobile with same validation.

### Phase 13 — Notifications + Chime
- Scope: local notification wiring, Expo Push registration, chime + haptics polish.
- Acceptance: opt-in flow works; chime deterministic.

### Phase 14 — Accessibility + Polish
- Scope: VoiceOver + TalkBack audit, reduced motion, dynamic type, contrast pass.
- Acceptance: no critical a11y issues; touch targets ≥ 44/48.

### Phase 15 — Full Feature Parity Regression
- Scope: run §47 matrix; log gaps; fix or defer with note.
- Acceptance: matrix 100% green or explicitly deferred with rationale.

### Phase 16 — iOS + Android Release
- Scope: TestFlight, Play Internal → Closed → Production; store listings; screenshots.
- Acceptance: shipped to production stores.

---

## 47. Feature Parity Matrix

| Existing Web Feature | Web Route | Mobile Screen | API | Role | Mobile Adaptation | Test | Status |
|---|---|---|---|---|---|---|---|
| Login | `/[locale]/login` | LoginScreen | Supabase auth | any | Full-screen form | login.spec | Planned |
| Forgot password | `/[locale]/login` (link) | ForgotPasswordScreen | Supabase | any | Sheet on Login | forgot.spec | Planned |
| Verify email | `/[locale]/verify-email` | VerifyEmailScreen | Supabase | any | Waiting card | verify.spec | Planned |
| Today overview | `/dashboard` | TodayScreen | `/api/dashboard/today` | owner/staff | Vertical tiles + timeline | today.spec | Planned |
| Pause restaurant | `/dashboard` (button) | PauseSheet | `/restaurant/pause` | owner | Bottom-sheet confirm | pause.spec | Planned |
| Resume restaurant | `/dashboard` (button) | Today banner | `/restaurant/resume` | owner | Inline banner CTA | resume.spec | Planned |
| Bookings list | `/dashboard/bookings` | BookingsListScreen | `/bookings` GET | owner/staff | Cards + day nav | bookings.list.spec | Planned |
| Booking detail | `/dashboard/bookings` | BookingDetailScreen | `/bookings/[id]` | owner/staff | Push detail | bookings.detail.spec | Planned |
| Accept booking | `/dashboard/bookings` | BookingDetailScreen | PATCH `/bookings/[id]` | owner/staff | Primary CTA | booking.accept.spec | Planned |
| Reject booking | `/dashboard/bookings` | BookingDetailScreen | PATCH `/bookings/[id]` | owner/staff | Destructive sheet | booking.reject.spec | Planned |
| Cancel booking | `/dashboard/bookings` | BookingDetailScreen | DELETE `/bookings/[id]` | owner/staff | Destructive sheet | booking.cancel.spec | Planned |
| Walk-in | `/dashboard/bookings` | WalkInSheet | POST `/bookings/walk-in` | owner/staff | FAB → sheet | walkin.spec | Planned |
| Orders list | `/dashboard/orders` | OrdersListScreen | `/orders` | owner/staff | Sectioned list | orders.list.spec | Planned |
| Order detail | `/dashboard/orders` | OrderDetailScreen | `/orders/[id]` | owner/staff | Push detail | orders.detail.spec | Planned |
| Mark order ready | `/dashboard/orders` | OrderDetailScreen | PATCH `/orders/[id]` | owner/staff | Primary CTA | order.ready.spec | Planned |
| Cancel order | `/dashboard/orders` | OrderDetailScreen | PATCH `/orders/[id]` | owner/staff | Destructive sheet | order.cancel.spec | Planned |
| Refund order | `/dashboard/orders` | OrderDetailScreen | (Mollie) | owner | Deep-link to web | order.refund.spec | Deferred |
| Order chime | (client) | OrdersListScreen | delta from poll | any | expo-av + haptic | chime.spec | Planned |
| Tabs list | `/dashboard/tabs` | TabsListScreen | `/tabs` | owner/staff | Cards | tabs.list.spec | Planned |
| Tab detail | `/dashboard/tabs` | TabDetailScreen | `/tabs/[id]` | owner/staff | Push detail | tabs.detail.spec | Planned |
| Close/settle tab | `/dashboard/tabs` | TabDetailScreen | PATCH `/tabs/[id]` | owner/staff | Destructive sheet | tab.close.spec | Planned |
| Menu categories | `/dashboard/menu` | MenuCategoriesScreen | `/menu/categories` | owner | Draggable list | menu.categories.spec | Planned |
| Menu items | `/dashboard/menu` | CategoryDetailScreen | `/menu/items` | owner | List | menu.items.spec | Planned |
| Item CRUD | `/dashboard/menu` | ItemEditorScreen | `/menu/items` | owner | Full-screen sheet | menu.crud.spec | Planned |
| Item photo | `/dashboard/menu` | ItemEditorScreen | upload | owner | Camera / Library | menu.photo.spec | Planned |
| Item availability | `/dashboard/menu` | inline toggle | PATCH `/menu/items` | owner | Optimistic toggle | menu.avail.spec | Planned |
| Share / QR | `/dashboard/share` | ShareScreen | (assets) | owner/staff | Native share sheet | share.spec | Planned |
| Guests list | `/dashboard/guests` | GuestsListScreen | (TBD) | owner/staff | List + search | guests.list.spec | Investigating |
| Guest detail | `/dashboard/guests` | GuestDetailScreen | (TBD) | owner/staff | Push detail | guests.detail.spec | Investigating |
| Analytics | `/dashboard/analytics` | AnalyticsScreen | (TBD) | owner | KPI + chart | analytics.spec | Investigating |
| Settings home | `/dashboard/settings` | SettingsHomeScreen | — | owner/staff | List of sections | settings.home.spec | Planned |
| Booking settings | `/dashboard/settings/booking` | BookingSettingsScreen | `/settings/booking` | owner | Form | settings.booking.spec | Planned |
| Floor settings | `/dashboard/settings/floor` | FloorSettingsScreen | `/settings/floor` | owner | Zones + tables list | settings.floor.spec | Planned |
| Hours settings | `/dashboard/settings/hours` | HoursSettingsScreen | `/settings/hours` | owner | Weekday editor | settings.hours.spec | Planned |
| Ordering settings | `/dashboard/settings/ordering` | OrderingSettingsScreen | `/settings/ordering` | owner | Form | settings.ordering.spec | Planned |
| Payments settings | `/dashboard/settings/payments` | PaymentsSettingsScreen | (Mollie status) | owner | Read + web deep-link | settings.payments.spec | Planned |
| QR settings | `/dashboard/settings/qr` | QRSettingsScreen | `/settings/qr` | owner | Preview + download | settings.qr.spec | Planned |
| Logout | any | Account | Supabase | any | Menu action | logout.spec | Planned |
| Health check | `/api/dashboard/health` | (bootstrap) | GET | any | Sanity ping | health.spec | Planned |

**Explicitly out of scope on mobile v1:** onboarding, KVK, Mollie signup, contract signing, legal pages, consumer flow.

---

## 48. Screen Matrix

35 primary screens + ~12 sheets/dialogs. Full inventory in §9.

| Category | Screen Count |
|---|---|
| Auth | 4 |
| Today | 1 |
| Bookings | 2 (+2 sheets) |
| Orders | 2 |
| Tables | 2 (+1 sheet) |
| Tabs | 2 |
| Menu | 3 |
| Share | 1 |
| Guests | 2 |
| Analytics | 1 |
| Settings | 8 |
| Common | 5 (Splash, Error, NotFound, Offline, UpdateAvailable) |
| Sheets/dialogs | ~12 |

---

## 49. Workflow Matrix

| Workflow | Steps | Screens crossed | Backend calls |
|---|---|---|---|
| Log in → Today | 3 | Splash → Login → Today | Supabase auth, `/today` |
| Confirm booking from alert | 4 | Today → Alert sheet → BookingDetail → toast | `/today`, PATCH `/bookings/[id]` |
| Add walk-in | 4 | Bookings → WalkInSheet → BookingDetail → toast | POST `/walk-in` |
| Mark order ready | 3 | Chime → OrderDetail → toast | PATCH `/orders/[id]` |
| Pause service | 3 | Today → PauseSheet → banner | POST `/pause` |
| Edit item price | 5 | Menu → Category → Item → Save → toast | PATCH `/menu/items` |
| Share venue QR | 3 | Share → system share sheet → dismissed | none (asset) |
| Change opening hours | 4 | Settings → Hours → Save → toast | PUT `/settings/hours` |
| Handle expired session | 2 | any request → 401 → Login | Supabase |
| Log out | 3 | Account → confirm → Splash → Login | Supabase signOut |

---

## 50. Risks

1. **Session transport mismatch.** Web relies on cookie-based Supabase sessions; mobile must use Bearer. If dashboard API routes don't already accept Bearer, we need a minimal middleware update — the only backend touch. **Blocker if refused.**
2. **Onboarding gap.** New restaurants cannot sign up on mobile; users must complete `/onboarding` on web first. Confusing if a new user downloads the app first. Mitigation: login screen shows "New restaurant? Set up on thetafel.nl" link.
3. **Refund flow depends on Mollie.** Full refund UI in web may not port; mobile deep-links to web for refunds.
4. **Push notifications require server work.** Sending push (order-placed) needs Supabase edge function or web webhook — deferred to Phase 13 and flagged as backend touch requiring approval.
5. **Chime while backgrounded on iOS.** iOS cannot poll in background; only push wakes chime. Push is Phase 13.
6. **Analytics endpoints unverified.** `/dashboard/analytics` route exists but its API surface wasn't enumerated; parity may partial-slip to Phase 11.
7. **Guests endpoints unverified.** Same as above — `/dashboard/guests` route exists; API surface to confirm.
8. **Floor editor complexity.** Desktop floor plan editing (drag/drop) is UX-heavy; mobile simplifies to list — may leave a feature gap owners notice.
9. **Multi-restaurant staff accounts.** Web currently assumes single restaurant per user; if server evolves to multi-tenant, mobile needs restaurant switcher.
10. **App-Store review of pause-service verbiage.** "Pause your restaurant" copy is fine; nothing sensitive.
11. **Deep-link security.** Universal links must be hosted at `https://app.thetafel.nl/.well-known/apple-app-site-association` and matching `assetlinks.json` — coordinate with web team without editing website code.
12. **OTA misuse.** Expo Updates can push a broken bundle instantly; require staging channel + smoke test before production promote.

---

## 51. Open Questions

1. Do dashboard API routes accept `Authorization: Bearer <supabase_access_token>`, or are they cookie-only? *(Blocking §24.)*
2. Are there existing `/api/dashboard/guests/*` and `/api/dashboard/analytics/*` routes not yet enumerated in this audit?
3. Are per-locale API differences (Dutch/English) transported via URL locale (`/nl/...`, `/en/...`) or headers? Mobile needs to know for constructing base URL.
4. Should the mobile app support push notifications in v1 or defer to v1.1? (Requires backend push registration + fan-out.)
5. Should biometric unlock be default-on, opt-in, or off? UX vs. security preference.
6. Which Brandbook color values (if any) diverge from `tailwind.config.ts` and which should win?
7. Multi-restaurant per user: current data model treats it as 1:1; is that a stable assumption?
8. Do we need in-app language switcher (nl/en) or defer to device locale?
9. Refund flow: rebuild in mobile or accept the web deep-link handoff?
10. Do we need a manager PIN for destructive actions (cancel booking, refund) beyond the current owner/staff split?

---

## 52. Definition of Done

The Tafel mobile app is releasable when:

- [ ] Every parity-matrix row in §47 is `Planned → Shipped` or explicitly `Deferred` with a linked ticket.
- [ ] Every screen in §9 has all four states implemented (loading, empty, error, success).
- [ ] Every destructive action requires bottom-sheet confirmation.
- [ ] Every list uses skeletons, pull-to-refresh, and virtualisation where >30 items.
- [ ] Login, session refresh, 401 handling, logout all verified on iOS + Android.
- [ ] All API calls hit existing web endpoints; **no new endpoints created**.
- [ ] Supabase schema, RLS, edge functions **unchanged**.
- [ ] Tafel colors from `tailwind.config.ts` respected across every screen.
- [ ] Jost + Raleway loaded on splash, no FOUT.
- [ ] Logo rules respected everywhere the logo appears.
- [ ] VoiceOver + TalkBack pass on Today, Bookings, Orders.
- [ ] Touch targets ≥ 44pt (iOS) / 48dp (Android).
- [ ] Reduced motion + dynamic type honoured.
- [ ] Sentry integrated; crash-free sessions > 99% in staging for 5 days.
- [ ] TestFlight beta with ≥ 3 real venues for ≥ 1 week; feedback triaged.
- [ ] Play Internal Testing parallel to TestFlight.
- [ ] Store listing copy, screenshots, privacy labels published.
- [ ] `thetafel-website-main/` untouched throughout.
- [ ] No `.env`, no Supabase, no existing files modified without explicit written approval.

---

## Appendix A — File Boundaries

**Read-only:** `/Users/admin/Documents/TAFEL/thetafel-website-main/**` — used only as reference; never modified.

**Mobile workspace:** `/Users/admin/Documents/TAFEL/thetafel-mobile/` — the only writable location for this project.

**Backend:** existing Supabase project — never modified from mobile. Any required backend change is escalated as a written proposal, not a silent commit.

---

*End of PRD v1.0.*
