# The Tafel — Mobile API contract (v1)

Single source of truth for the mobile app's use of the website's dashboard API.
Server code is the authority; if this file and the code disagree, the code wins and this file is a bug.

---

## 1. Base URL

```
https://www.thetafel.nl
```

**Never the apex `https://thetafel.nl`.** The apex answers every request with `307 → https://www.thetafel.nl/...`,
and a `fetch` that follows a cross-origin redirect **drops the `Authorization` header**, so the request arrives
unauthenticated (401). Every API call, `EXPO_PUBLIC_API_BASE_URL` and the share-link origin must use `www`.
(`/api/dashboard/me` returns `restaurant.public_origin`; use that for guest-facing links such as the booking link.)

## 2. Authentication

- Sign in with Supabase Auth (email + password) using the public URL + anon key. Nothing else is a secret in the app.
- Send `Authorization: Bearer <session.access_token>` on every request. No cookies.
- The server validates the token with Supabase (`auth.getUser`) on every call, then resolves the restaurant from the
  caller's **active `restaurant_staff` membership**. Roles: `owner | manager | service | kitchen`.
- A deactivated user (membership deactivated) is refused: `404 restaurant_not_found` or `403 not_staff`
  (depends on the route family, see §3). Treat both as "sign out and show the deactivated message".
- Refresh the token with the Supabase SDK (`getSession()` before each call). On `401`, refresh once; if it is still
  `401`, sign out.

## 3. Errors

There are **two JSON error shapes today** (older routes vs newer routes). Both are stable; do not expect them to be unified.

```jsonc
// Shape A — older routes (bookings, orders, tabs, today, health, settings GET, pause/resume, bookings/[id]/*)
{ "error": "not_authenticated" }
// Shape B — newer routes (me, tables, staff, guests, menu, analytics, account/*, business, notifications, branding)
{ "ok": false, "code": "forbidden" }          // sometimes + "message": "..."
```

**Client rule:** `const code = body.code ?? body.error`. Also handle a non-JSON body (e.g. an HTML 404 for an unknown path).

| HTTP | code | Meaning / what the app does |
|---|---|---|
| 401 | `not_authenticated` | No/invalid token. Refresh once, else sign out. |
| 403 | `forbidden` | Role may not do this. App should have hidden it (use `/me`); show "no access". |
| 403 | `not_staff` | Valid login but no active membership (e.g. deactivated). Sign out + message. |
| 404 | `restaurant_not_found` | Same cause as above on newer routes. Sign out + message. |
| 404 | `not_found` | Id does not exist **or belongs to another restaurant** (never reveals which). |
| 402 | `upgrade_required` | Plan too low (guests, insights need Plus; revenue/VIP need Premium). Show the upgrade note. |
| 400 | `invalid_body`, `validation_error`, or a field code (`price_negative`, `invalid_phone`, `name_nl_required` …) | Show the field message; the code identifies the field. |
| 409 | `already_cancelled`, `already_attended`, `already_no_show`, `terminal_state`, `already_terminal`, `already_advanced`, `already_closed`, `too_early` | Booking/order/tab already moved on (monitor: another device acted). Refresh the item. |
| 409 | `table_conflict`, `half_full_violated`, `outside_availability`, `over_capacity`, `slot_temporarily_busy` | Booking edit / walk-in conflicts. |
| 409 | `already_refunded` | **Double refund guard.** The money is already back; refresh. |
| 409 | `refund_in_progress` | A refund for this payment is running right now. Wait and refresh. |
| 409 | `not_paid`, `not_completed`, `not_refundable`, `no_deposit`, `use_refund`, `use_cancel_endpoint` | Refund/cancel not allowed in this state. |
| 502 | `refund_failed` | **Mollie did not confirm the refund. Nothing was changed.** Show: nl "Terugbetaling mislukt — probeer het later opnieuw of neem contact op met support." / en "Refund failed — try again later or contact support." The same call can be retried. |
| 429 | `rate_limited` | Honour the `Retry-After` header (seconds). |
| 500 | `db_error`, `update_failed`, `processing_failed` | Server problem. Generic error + retry. |

Money actions are **never optimistic**: show an explicit pending state until the response, then refresh.

## 4. Role and plan: `GET /api/dashboard/me` (call right after login, and on app foreground)

Permission: any active staff. The server computes everything the app may show; **the app must not keep its own
copy of the permission map** (and must not infer anything from the role name).

```jsonc
{
  "user": { "id": "uuid", "email": "owner@restaurant.nl", "full_name": "Owner", "language": "nl" },
  "restaurant": {
    "id": "uuid", "slug": "draft-1712ca503d74448f", "name": "OTS",
    "tier": "starter",                       // starter | plus | premium
    "paused": false,
    "pause_reason": null,                    // manual | billing_suspended | subscription_cancelled | null
    "billing_status": "none",                // trialing | active | past_due | suspended | cancelled | none
    "public_origin": "https://www.thetafel.nl",
    "support_email": "hello@thetafel.nl",
    "support_phone": null                    // there is no support phone number today
  },
  "role": "manager",                         // owner | manager | service | kitchen
  "kitchen_mode": false,                     // true only for role=kitchen: show the Orders queue only
  "tabs": ["today", "bookings", "orders", "tables", "menu", "settings"],
  "settings_rows": ["account", "hours", "floor", "booking", "ordering", "qr", "share", "notifications", "team", "privacy", "branding", "guests", "analytics"],
  "can": {
    "bookings_read": true, "bookings_manage": true, "bookings_edit": true, "deposit_refund": true,
    "orders_read": true, "orders_manage": true, "order_refund": true, "tabs_manage": true,
    "menu_read": true, "menu_edit": true,
    "guests_read": false, "guests_edit": false, "guests_vip": false, "guests_export": false,
    "insights_read": false, "insights_revenue": false,
    "settings_edit": true, "staff_manage": true, "payments_manage": false, "billing_manage": false,
    "pause_restaurant": true
  },
  "locked_by_tier": ["guests_read", "guests_edit", "guests_vip", "guests_export", "insights_read", "insights_revenue"]
}
```

How to use it:
- Render only the `tabs` and `settings_rows` listed. A key in `locked_by_tier` means "this role may use it but the plan does not
  include it": show the row/screen with an upgrade note instead of hiding it (and do not call the endpoint; it would return 402).
- Gate every button on `can.*` (table in §6). A `false` flag means the server would answer `403`.
- `kitchen_mode`: kitchen staff see only Orders (queue) and Settings → Account.
- `paused` / `pause_reason` / `billing_status`: drive the same banners as the website Today page.
- Roles by default (from the server's permission map):

| | owner | manager | service | kitchen |
|---|---|---|---|---|
| tabs | all 6 | all 6 | today, bookings, orders, tables, settings | orders, settings |
| settings rows | all 16 | all except `business`, `payments`, `billing` | `account`, `guests` (read-only) | `account` |

### `can` key → server permission(s)
| key | server action(s) (`lib/dashboard/permissions.ts`) | extra plan rule |
|---|---|---|
| bookings_read | booking.read | |
| bookings_manage | booking.mark_attended + booking.mark_no_show + booking.cancel + booking.walk_in.create | |
| bookings_edit | booking.edit | |
| deposit_refund | booking.refund_deposit | |
| orders_read | order.read | |
| orders_manage | order.status.advance (cancel is `order.cancel`: owner/manager/service) | |
| order_refund | order.refund | |
| tabs_manage | tab.close | |
| menu_read / menu_edit | menu.read / menu.item.edit + menu.category.edit | |
| guests_read / guests_edit / guests_export | guests.read / guests.note.edit / guests.export | Plus+ |
| guests_vip | guests.vip.toggle | Premium |
| insights_read | insights.read | Plus+ |
| insights_revenue | insights.read | Premium |
| settings_edit | settings.hours/floor/booking/ordering/qr .edit | |
| staff_manage | settings.staff.invite | |
| payments_manage | settings.payments.reconnect | owner only |
| billing_manage | settings.billing.change_tier | owner only |
| pause_restaurant | restaurant.pause | |

## 5. Push notifications (server → staff phones)

The server sends a push through the Expo Push API when a **new order** or a **new booking** arrives, so staff hear it
with the phone locked. The app only has to (1) register its Expo push token, (2) create two Android channels, and
(3) open the right screen when a notification is tapped. The server never sends a push for anything the staff member did
themselves (walk-ins, status changes, cancellations).

### 5.1 Register and unregister the token

Both calls: Bearer header (§2), any **active** staff member (owner, manager, service, kitchen). JSON in, JSON out, `Cache-Control: no-store`.
Errors use shape B (§3).

`POST /api/dashboard/push-token`
```jsonc
// request
{ "expo_token": "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]", "platform": "ios" }   // platform: "ios" | "android"
// 200
{ "ok": true }
```
- Upsert by `expo_token`: the same token again just refreshes it (safe to call on every app start). If the token already belongs to
  another user (a shared phone, someone else logged in), it **moves** to the caller.
- The token is stored for the caller's restaurant. A user has at most 10 tokens (oldest are dropped).
- `400 { "ok": false, "code": "invalid_token" }` unless `expo_token` matches `ExponentPushToken[...]` or `ExpoPushToken[...]`
  (letters, digits, `-`, `_` inside the brackets).
- `400 { "ok": false, "code": "invalid_platform" }` unless `platform` is `"ios"` or `"android"`.
- `401` not signed in (shape B `not_authenticated`), `404/403` deactivated user (§2), `429 { "ok": false, "code": "rate_limited" }` (60 per hour per user).

`DELETE /api/dashboard/push-token`
```jsonc
// request
{ "expo_token": "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]" }
// 200
{ "ok": true }      // also 200 when the token was not registered
```
- Removes **only the caller's own** token (someone else's token is left alone; still `200`).
- `400 { "ok": false, "code": "invalid_token" }` for a malformed token.

### 5.2 When the app must call them

| Moment | Call |
|---|---|
| After login, once permission is granted and `getExpoPushTokenAsync` returned a token | `POST` |
| On every app start while signed in, and whenever the token changes (`Notifications.addPushTokenListener`) | `POST` (upsert) |
| On logout, **before** signing out (the Bearer token must still be valid) | `DELETE` |

If the `DELETE` fails (offline, expired session) just continue the logout: the server also removes tokens by itself when
Expo reports the device as gone (after an uninstall), and when a staff member is **deactivated** all their tokens for that restaurant are deleted.
Never call `POST` for a user who is signed out.

### 5.3 Who gets which push

| Event | Recipients (active staff with a registered token) |
|---|---|
| New order | owner, manager, service **and kitchen** |
| New booking | owner, manager, service (**not** kitchen). Only when the restaurant's `notify_restaurant_new_booking` setting is on |

"New order" means: a **takeaway or QR order that was just paid** (Mollie confirmed), **or a QR pay-at-table order the moment the guest places it**.
Each person gets the text in **their own language** (`restaurant_staff.language`, set with `POST account/language`, default `nl`).
There is **no guest name or other personal data** in any push.

### 5.4 The message the phone receives

Standard Expo push message (the app does not parse the server request, only what the OS delivers):

```jsonc
// new order
{ "title": "Nieuwe bestelling",            // en: "New order"
  "body":  "QR-AB12 · Tafel 7 · 3 items",  // QR: "<ref> · Tafel <label> · <n> items"; takeaway: "<ref> · Afhalen · <n> items"; en: "Table 7" / "Takeaway"
  "data":  { "type": "order", "id": "<order uuid>" },
  "sound": "new_order.wav", "channelId": "orders_alert_v1", "priority": "high" }

// new booking
{ "title": "Nieuwe reservering",           // en: "New booking"
  "body":  "za 10 okt · 19:00 · 4 personen", // en: "Sat 10 Oct · 19:00 · 4 guests"; time is Europe/Amsterdam, 24 h
  "data":  { "type": "booking", "id": "<booking uuid>" },
  "sound": "default", "channelId": "bookings", "priority": "high" }
```

`data.type` is `"order"` or `"booking"`; `data.id` is the row id used by the endpoints in §6
(`GET /api/dashboard/bookings/[id]`, orders list item `id`). Unknown `type` values must be ignored (more may be added).

New-order pushes carry the app's own chime (APP-11): `sound` is the bundled file name `new_order.wav` (the app ships it
through the `expo-notifications` config plugin `sounds` option, so it is in Android `res/raw` and the iOS bundle).
Bookings keep the OS default sound.

### 5.5 Android channels (create both at app start, before the first notification)

| Channel id | Used for | Required settings |
|---|---|---|
| `orders_alert_v1` | new orders | importance MAX, sound `new_order.wav`, vibration on |
| `bookings` | new bookings | importance HIGH, sound `default` |

```ts
await Notifications.setNotificationChannelAsync('orders_alert_v1', { name: 'Bestellingen', importance: Notifications.AndroidImportance.MAX, sound: 'new_order.wav', enableVibrate: true });
await Notifications.setNotificationChannelAsync('bookings',        { name: 'Reserveringen', importance: Notifications.AndroidImportance.HIGH, sound: 'default' });
await Notifications.deleteNotificationChannelAsync('orders'); // pre-APP-11 channel (default sound), no longer used
```
Android fixes a channel's sound when the channel is first created, so changing the sound always means a **new channel id**
(the `_v1` suffix). The old `orders` channel is no longer sent to and the app deletes it.
A `channelId` that does not exist on the phone (an app build from before APP-11) falls back to Android's default channel,
which still makes the default sound but is easy to mute by accident, so create both.

### 5.6 Tapping a notification

Read `data.type` and `data.id` and open the matching screen: `order` → the order detail, `booking` → the booking detail
(reload it from the API; the push carries no details beyond the short text). If the app was closed, finish login first, then navigate.

### 5.7 Behaviour you can rely on

- A failed push never affects the order or booking; the server fires pushes after the order or booking is saved and swallows every error. There is **no retry**; if a phone is offline the push is delivered by Expo/APNs/FCM when it can be.
- A paid-order webhook that Mollie repeats does not push twice. A booking created through a deposit flow pushes once, when the booking exists.
- Nothing is sent for staff-created bookings (walk-ins) or dashboard edits.

## 6. Endpoints

All paths are under the base URL, all need the Bearer header, all responses are JSON and `Cache-Control: no-store`.
"Perm" is the server action that is checked (see §4); the response to a missing permission is `403 forbidden`.

### Identity / restaurant
| Method + path | Perm | Notes |
|---|---|---|
| `GET /api/dashboard/me` | any staff | §4 |
| `GET /api/dashboard/health` | any staff | `{ ok, restaurant_id, staff_role, slug }` — prefer `/me` |
| `POST /api/dashboard/restaurant/pause` / `resume` | restaurant.pause / restaurant.resume | empty body. Same behaviour as the website's pause/resume buttons. |

### Today
`GET /api/dashboard/today` (today.read: owner/manager/service) → `{ alerts[], tiles, bookings[], orders[], now_iso }`.
Each booking in `bookings[]` has the usual fields plus `deposit` (see Bookings) and `deposit_paid_cents`.

### Bookings
| Method + path | Perm | Body → response |
|---|---|---|
| `GET /api/dashboard/bookings?date=YYYY-MM-DD` | booking.read | `{ civilDate, windows[], bookings[] }` (each booking has `deposit`) |
| `GET /api/dashboard/bookings/{id}` | booking.read | `{ booking, guestSummary, guestNote, history[], delivery }` (`booking.deposit`), `404 not_found` for another restaurant's id |
| `POST /api/dashboard/bookings/{id}/attend` | booking.mark_attended | → `{ ok, booking }`. **Never refunds the deposit** (it is deducted from the bill). |
| `POST /api/dashboard/bookings/{id}/no-show` | booking.mark_no_show | allowed 30 min after the slot (`409 too_early`). **Deposit is kept**, guest is emailed. → `{ ok, booking, deposit: { status: "kept" \| "none", amount_cents } }` |
| `POST /api/dashboard/bookings/{id}/cancel` | booking.cancel | `{ reason? }` → `{ ok, booking, deposit: { status: "refunded" \| "refund_failed" \| "not_applicable" \| "already_refunded", amount_cents } }`. A paid deposit is **always fully refunded** on a staff cancel; if the refund fails the booking is still cancelled and `deposit.status = "refund_failed"` (use the retry below). |
| `POST /api/dashboard/bookings/{id}/deposit-refund` | booking.refund_deposit (owner/manager) | **Retry of a failed deposit refund.** no body. `200 { ok, deposit: { status: "refunded" } }` · `409 already_refunded \| refund_in_progress \| no_deposit \| not_refundable` · `502 refund_failed` · `403` for service/kitchen. Works with a Bearer token. |
| `POST /api/dashboard/bookings/{id}/edit` | booking.edit | edit slot / party / zone / tables / note (see `BookingEditPatch`) |
| `POST /api/dashboard/bookings/walk-in` | booking.walk_in.create | `{ full_name, party_size, zone_id, table_ids[], phone?, guest_note?, duration_minutes? }` |

Every booking object (list, detail `booking`, and Today `bookings[]`) carries `booking_ref` (string, e.g. `"TFL-4K7P2M"`): the public booking reference the guest sees in their email and manage link. Use it for the booking-link QR card and for support lookups.

`deposit` object (on every booking; `null` when there is no deposit):
```jsonc
{
  "amount_cents": 1500, "currency": "EUR",
  "status": "paid",        // paid | pending | refunded | kept | refund_failed   (+ "failed" if the payment itself failed)
  "line": { "nl": "Aanbetaling €15,00 — verrekenen met de rekening", "en": "Deposit €15.00 — deduct from the bill" }
}
```
`line` is non-null only while `status = "paid"` — show it on the booking card/detail and on Today ("deduct from the bill"). Status meaning:
`paid` held (deduct at the till) · `kept` restaurant keeps it (no-show / late guest cancel) · `refunded` returned to the guest ·
`refund_failed` cancelled but the refund did not go through (offer the retry button when `can.deposit_refund`) · `pending` payment not completed.

Copy for the staff cancel dialog when `deposit.status = "paid"` — nl: "De gast krijgt de aanbetaling van €X volledig terug. Terugbetaling duurt 1–3 werkdagen via Mollie. De gast ontvangt een annuleringsmail met de terugbetaling." · en: "The guest gets the €X deposit back in full. Refunds take 1–3 business days via Mollie. The guest receives a cancellation email with the refund."
For no-show with a paid deposit — nl: "De aanbetaling van €X blijft bij het restaurant. De gast krijgt hierover een e-mail." · en: "The €X deposit stays with the restaurant. The guest gets an email about it."

### Orders
| Method + path | Perm | Notes |
|---|---|---|
| `GET /api/dashboard/orders` | order.read (**all roles**, incl. kitchen) | `{ active[], completedToday[], now_iso, server_max_created_at }`. Website polls every 10 s; do the same. |
| `POST /api/dashboard/orders/{id}/advance` | order.status.advance (all roles); accepting a `pending` order also needs order.accept (owner/manager/service — kitchen gets `403 forbidden`, APP-12) | `{ to: OrderStatus }` |
| `POST /api/dashboard/orders/{id}/cancel` | order.cancel | `{ reason? }`. Cancelling does **not** refund a paid order; refund it afterwards. |
| `POST /api/dashboard/orders/{id}/refund` | order.refund (owner/manager) | `{ reason? }` → `200 { ok, order: { id, status: "refunded" } }`. Full refund only, paid QR/takeaway orders in status `completed` or `cancelled`. Errors: `409 already_refunded / refund_in_progress / not_paid / not_completed`, `502 refund_failed` (retryable). Confirm dialog copy: "Terugbetaling duurt 1–3 werkdagen via Mollie." / "Refunds take 1–3 business days via Mollie." |

### Tables and tabs
| Method + path | Perm | Notes |
|---|---|---|
| `GET /api/dashboard/tables` | tab.read (owner/manager/service; kitchen 403) | `{ tables: [{ id, name, zone_id, zone_name, capacity, open_tab_id }] }` — **no QR data**. |
| `GET /api/dashboard/tabs` | tab.read | `{ tabs[], totals, now_iso }` |
| `POST /api/dashboard/tabs/{id}/close` | tab.close | `{ settlement: "paid_at_table" \| "written_off", reason? }` (write-off needs `tab.write_off`: owner/manager) |

### Menu (menu.read / menu.* : owner/manager)
`GET /api/dashboard/menu` → `{ categories[], items[], totals }` (snake_case). Writes:
`POST menu/categories/create | reorder | {id}/update | {id}/delete`,
`POST menu/items/create | reorder | {id}/update | {id}/delete | {id}/toggle-86 | {id}/toggle-visibility`,
`POST menu/items/{id}/photo/upload` (multipart) `| photo/delete`,
`POST menu/items/{id}/variants/create | {variantId}/update | {variantId}/delete`.

**Menu photos — direct upload (APP-12).** Never send photo bytes to a `/api/*` route: Vercel rejects
request bodies over 4.5 MB at the edge (`413 FUNCTION_PAYLOAD_TOO_LARGE`, before our code runs), and a
phone photo is often bigger. Instead:

1. Shrink on the device: longest edge ≤ 1600 px, JPEG quality ~0.8 (the app uses expo-image-manipulator).
2. `POST menu/items/{id}/photo/upload-url { content_type: "image/jpeg" | "image/png" | "image/webp" }`
   (menu.item.photo.edit) → `{ ok, upload_url, path, token, max_bytes }`. The URL writes exactly one staging
   key `{restaurantId}/incoming/{itemId}-{uuid}.{ext}` in `menu-photos`.
3. `PUT upload_url` with the raw bytes, `Content-Type: <type>`, `x-upsert: false` (Supabase Storage; the bucket's
   5 MB / jpeg-png-webp limits apply; errors come back as 400/413/415 with `{ statusCode, error, message }`).
4. `POST menu/items/{id}/photo/attach { path }` → `{ ok, photo_path, photo_thumb_path }`. The server reads the
   staged object, runs the same validation + WebP processing as `photo/upload`, and always deletes the staged
   object. Errors: `400 bad_path` (not a key issued for this restaurant + item), `upload_missing`, `too_large`,
   `bad_mime`, `mime_mismatch`, `too_small`, `bad_aspect_ratio`, `corrupt`, `processing_failed`; `500 upload_failed | db_error`.

`photo/upload` (multipart) stays for older app builds; it fails above 4.5 MB.

### Guests (Plus+; `locked_by_tier` otherwise → `402 upgrade_required`)
`GET /api/dashboard/guests?q=&page=` (guests.read) · `GET /api/dashboard/guests/{id}` · `POST guests/{id}/note { note }` (guests.note.edit) ·
`POST guests/{id}/vip { vip: boolean }` (Premium) · `GET guests/export` (guests.export, CSV).

### Insights (Plus+; revenue Premium)
`GET /api/dashboard/analytics?range=7|30|90|custom&from=&to=` (insights.read) → core blocks; `revenue`, `revenueBreakdown`, `noShowCost` only when `isPremium`.

### Settings (owner/manager unless noted — **service/kitchen get 403**)
| GET | POST | Perm |
|---|---|---|
| `/api/dashboard/settings/hours` | same path | settings.hours.edit |
| `/api/dashboard/settings/floor` (includes QR tokens) | same path | settings.floor.edit |
| `/api/dashboard/settings/booking` | same path | settings.booking.edit |
| `/api/dashboard/settings/ordering` | same path | settings.ordering.edit |
| `/api/dashboard/settings/qr` | same path | settings.qr.edit |
| `/api/dashboard/notifications` → 7 booleans (`notify_booking_confirmed`, `notify_booking_cancelled`, `notify_order_confirmed`, `notify_order_ready`, `notify_restaurant_new_booking`, `notify_restaurant_new_order`, `notify_restaurant_booking_cancelled`) + `contact_email` | same path (same 7 booleans) | settings.notifications.edit |
| `/api/dashboard/business` → `{ editable: {display_name, trade_name, btw_number, contact_phone, contact_email, website, cuisine_type}, read_only: {kvk_number, legal_name, legal_form, sbi_code, legal_address} }` | same path (the `editable` fields) | settings.business.edit (**owner only**) |

Team (settings.staff.invite: owner/manager):
`GET /api/dashboard/staff` → `{ members: [{ id, name, email, role, status: "active"|"deactivated", last_active_at, is_self, assignable_roles[], can_toggle_active }], invites: [{ id, email, role, expires_at, expired, can_revoke }], invitable_roles[] }`;
`POST staff/invite { email, role }` · `POST staff/invite/revoke { inviteId }` · `POST staff/member { memberId, action: "role"|"deactivate"|"reactivate", role? }`.

### Account (every role: account.self_edit)
`POST /api/dashboard/account/name { displayName }` · `POST account/email { email }` · `POST account/password { currentPassword, newPassword }` ·
`POST account/language { locale: "nl"|"en" }` · `POST account/signout-all` (log out everywhere).
`POST /api/dashboard/push-token { expo_token, platform }` · `DELETE /api/dashboard/push-token { expo_token }`: register / unregister the device for push notifications (§5).

### Payments / billing / privacy / branding
Not in the app for launch — open the website (see §8). `GET https://www.thetafel.nl/api/v1/restaurants/mollie/status` exists (owner) if the app wants to show the Mollie state.

## 7. Authentication helper endpoints (public, no token)
`POST /api/auth/forgot-password { email }` — always `200` (no email enumeration), `429` when rate limited. **Use this instead of calling Supabase `resetPasswordForEmail` directly** so the same redirect and rate limit apply as on the website.

## 8. Web pages the app opens (in the system browser)
| Purpose | URL |
|---|---|
| Billing / plan / invoices / cancel | `https://www.thetafel.nl/dashboard/settings/billing` |
| Privacy (GDPR export / delete) | `https://www.thetafel.nl/dashboard/settings/privacy` |
| Branding (logo, hero) | `https://www.thetafel.nl/dashboard/settings/branding` |
| Payments (Mollie connect / reconnect) | `https://www.thetafel.nl/dashboard/settings/payments` |
| Sign up a new restaurant | `https://www.thetafel.nl` (onboarding happens on the web) |

(Use the `/nl` default path as is; add `/en` as a prefix for English: `https://www.thetafel.nl/en/dashboard/...`.)

## 9. Password reset / email-link redirects
Every auth email link in the website (password reset, sign-up, resend) points to `https://thetafel.nl/auth/confirm?...` (apex).
That is a **browser navigation**, so the apex's 307 → `www` is harmless there (the header-dropping problem only affects API calls).
The redirect URL must be on Supabase Auth's **Redirect URLs allow-list**, and the apex is the value known to work in production.
Therefore the app should **not** invent a new redirect: trigger resets through `POST /api/auth/forgot-password` (§7), or, if it must call
Supabase itself, use exactly `https://thetafel.nl/auth/confirm?type=recovery`. To move everything to `www`, first add
`https://www.thetafel.nl/**` to the Supabase Auth allow-list (dashboard setting, not visible from code), then change the website's three
`SITE_URL` constants together.

## 10. Not available yet (use the web)
Billing, privacy and branding JSON endpoints, and a team-list/billing-plan read beyond the above. Branding and privacy actions also have no GET API.
