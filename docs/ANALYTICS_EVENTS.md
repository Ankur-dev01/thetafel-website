# Analytics events (Plausible)

Plausible loads only after the visitor accepts analytics cookies
(`components/consent/PlausibleLoader.tsx`). Without consent no script loads and
nothing is sent. Events are fired client-side through `lib/analytics/events.ts`
(`trackEvent`) via the `components/analytics/TrackEvent.tsx` component.

## Events

| Event | Fired when | Where | Props |
|---|---|---|---|
| `booking_created` | The guest lands on the booking confirmation page | `app/[locale]/r/[slug]/book/confirmed/page.tsx` (reached from the wizard and from the deposit return page) | `slug` |
| `order_paid` | The order confirmation/status page loads for an order whose `payment_status` is `paid` | takeaway: `order/confirmed/[orderToken]/page.tsx`, QR pay-now: `qr/order/[orderToken]/page.tsx` | `slug`, `order_type` (`takeaway` or `qr`) |
| `qr_scanned` | The QR menu opens from a table token | `qr/[qrToken]/menu/page.tsx` | `slug`, `order_type` (`qr`) |

## Privacy rules

- Props are the restaurant slug and the order type only.
- No names, emails, phones, booking or order references, tokens, or amounts are sent.
- Pay-at-table orders (not paid yet) do not fire `order_paid`.

## Double-firing

`TrackEvent` stores `tafel:evt:<event>:<slug>:<ref-or-token>` in `sessionStorage`
the first time it fires, so a refresh of the same page in the same tab session
does not fire again. The key lives only in the visitor's browser; it is never sent.
A new tab session or a different device counts again; that is accepted.
If the visitor has not accepted analytics, the event goes into Plausible's queue
stub and is dropped when the page closes.

## Goals

Add each event name as a custom-event goal in the Plausible dashboard for
`thetafel.nl` (Site settings → Goals → Custom event). Add `slug` and
`order_type` as custom properties if you want to break them down.
