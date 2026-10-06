# Runbook — platform kill switch

Two platform-wide switches live in `public.platform_flags` (migration 033). They are the emergency brake for
"something is wrong, stop taking new orders / bookings on **every** restaurant, right now".

| Flag | When `enabled = true` |
|---|---|
| `ordering_paused` | No NEW QR or takeaway orders (API answers `503 { "code": "platform_paused" }`). QR menu and takeaway pages show: nl "Online bestellen is tijdelijk niet beschikbaar. Bestel bij de bediening." / en "Online ordering is temporarily unavailable. Please order with staff." |
| `bookings_paused` | No NEW online bookings, and no new deposit payment can be started (same 503). The booking page shows: nl "Online reserveren is tijdelijk niet beschikbaar. Bel het restaurant om te reserveren." / en "Online booking is temporarily unavailable. Please call the restaurant." plus the restaurant's phone number if it has one. |

**Never affected:** existing orders and bookings, payments already in progress, Mollie webhooks, refunds, cancellations,
guest manage links, and the whole dashboard (staff keep working normally).

One consequence to know: a guest who already paid a booking deposit but only submits the booking *after* you switched
`bookings_paused` on gets the 503. Their deposit is not lost: the orphan-deposit sweep in the booking-reminders cron refunds
any paid deposit with no booking after 30 minutes automatically.

## Turn a switch ON (one action in the Supabase SQL editor)

Supabase dashboard → project `ipjzrprddlsxjsiiozgh` → SQL editor → run **one** of:

```sql
-- stop new QR + takeaway orders everywhere
update public.platform_flags
   set enabled = true, updated_at = now(), updated_by = '<your name>'
 where key = 'ordering_paused';

-- stop new online bookings everywhere
update public.platform_flags
   set enabled = true, updated_at = now(), updated_by = '<your name>'
 where key = 'bookings_paused';
```

## Turn a switch OFF

```sql
update public.platform_flags
   set enabled = false, updated_at = now(), updated_by = '<your name>'
 where key = 'ordering_paused';

update public.platform_flags
   set enabled = false, updated_at = now(), updated_by = '<your name>'
 where key = 'bookings_paused';
```

## Check the current state

```sql
select key, enabled, updated_at, updated_by from public.platform_flags order by key;
```
Both rows must read `enabled = false` in normal operation.

## How fast does it take effect?

The app caches each flag **for at most 15 seconds per server instance** — so from "run the SQL" to "every guest sees the
message" is at most ~15 s (plus the page refresh on the guest side). No deploy, no restart.

## If the database itself is unreachable

The flag read **fails open**: the switch counts as "not paused" and the error is logged (`[platform/flags] read failed`),
so a database hiccup can never switch off a whole restaurant's service by accident. If the database is down the booking and
order routes fail on their own anyway.

## What this is not

There is no admin screen for this on purpose (this batch). The table has Row Level Security enabled with **no policies**, so
only the service role (the server, and the SQL editor) can read or write it.
