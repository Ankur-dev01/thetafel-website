# Runbook: monitoring and alerting

Two independent signals: **Sentry** (errors inside the app) and an **uptime
monitor** (is the site and database answering). Both are set up (checked December 2026).

## What is in the code

- `GET /api/health` (public). One cheap database read with a 3 s timeout.
  - OK: `200 {"ok":true,"db":"ok","time":"<iso>"}`
  - DB down or slow: `503 {"ok":false,"db":"down"}`
  - `Cache-Control: no-store`, rate-limited per IP (120/min). No secrets in the body.
- Sentry via `@sentry/nextjs`: `instrumentation.ts` (server + edge),
  `instrumentation-client.ts` (browser), `app/global-error.tsx`.
  - Enabled only when `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` is set.
  - **Sends nothing outside production builds**: `enabled` needs a DSN **and** `NODE_ENV === 'production'`, so
    `next dev` and local test runs never report, even with a DSN in `.env.local`.
  - `environment` comes from `VERCEL_ENV` (`production` / `preview`); `release` from `VERCEL_GIT_COMMIT_SHA`.
  - Errors, plus tracing at **10% in production only** (0 elsewhere). **Session replay is off**
    (`replaysSessionSampleRate: 0`, `replaysOnErrorSampleRate: 0`, no Replay integration): it would record
    guests' screens (names, emails, phones), a GDPR risk. Logs integration is off, no breadcrumbs.
    `dataCollection` turns off IP addresses, cookies, headers, bodies, URL queries and database values.
  - Every error (`beforeSend`) and trace span (`beforeSendSpan`) is scrubbed by `lib/monitoring/scrub.ts`: URL query
    strings and link tokens dropped; user dropped; request cookies, body and
    query string dropped; keys such as email, phone, authorization, cookie, token become
    `[Filtered]`; emails and phone-like numbers inside text become `[email]` / `[phone]`.
  - `next.config.ts` is wrapped in `withSentryConfig`. Source maps upload during the Vercel build **only** when
    `SENTRY_AUTH_TOKEN` (plus `SENTRY_ORG`, `SENTRY_PROJECT`) is set; otherwise nothing is uploaded, build telemetry
    is off, and the build is otherwise unchanged.

## Mobile app (Sentry project `tafel-mobile-app`)

- `@sentry/react-native`, started in `thetafel-mobile/src/lib/monitoring/sentry.ts`. Reports from installed
  builds only: uncaught errors, the full-screen error page, native crashes, and 10% performance traces.
- Personal data: IP address, user, breadcrumbs, screenshots and replay are off; the rest goes through
  `scrubEvent` (errors and traces). Offline / expired-session errors are not reported.
- The SDK has native code, so it only works in builds made after it was added; an over-the-air update cannot
  add it to an older build.
- Readable stack traces: add `SENTRY_AUTH_TOKEN` (a Sentry organization token) to the EAS **production**
  environment, visibility "Sensitive". Builds and over-the-air updates then upload source maps by themselves.
  Without it (`SENTRY_ALLOW_FAILURE`) nothing breaks, but errors show minified code positions.

## Ankur: set up Sentry (about 10 minutes)

1. Create a Sentry account at sentry.io, choose the **EU (Frankfurt) data region**.
2. Create a project, platform **Next.js**. Copy the DSN (looks like `https://<key>@o<id>.ingest.de.sentry.io/<id>`).
3. In Vercel → Project → Settings → Environment Variables, add for **Production** (and Preview if wanted):
   - `SENTRY_DSN` = the DSN
   - `NEXT_PUBLIC_SENTRY_DSN` = the same DSN
   - For readable stack traces: `SENTRY_AUTH_TOKEN` (org auth token), `SENTRY_ORG`, `SENTRY_PROJECT`
4. Redeploy (env vars apply to new deploys only).
5. In Sentry → Alerts → Create alert → **Issues**: condition "A new issue is created",
   action "Send a notification to" → your email **and** the Sentry mobile app (install it and log in
   for push). Name it "New issue".
6. Verify: Sentry → Settings → Projects → your project → Client Keys shows the DSN as active.
   The first real error in production appears under Issues; there is deliberately no test route.

## Uptime monitor (Better Stack)

One monitor, "The Tafel website": `https://www.thetafel.nl/api/health` every 3 minutes (the free plan's shortest
interval) from four regions. Up means the answer contains `"ok":true`. After a failure lasting 60 seconds it opens an
incident and e-mails everyone on the Better Stack team. Phone push, SMS and calls need a paid plan or extra setup.

If the monitor is ever paused, it sends nothing: check that it says "Up" before a launch.

## When an alert fires

- `/api/health` 503: the database is unreachable or slow. Check Supabase status and the project dashboard first.
  Existing pages may still render from cache.
- Sentry "new issue": open it, read the route and the scrubbed message. Do not look for guest
  details in Sentry; they are removed on purpose. Use the audit log / database for those.
- Orders or bookings misbehaving platform-wide: use the kill switch, see `docs/RUNBOOK_KILL_SWITCH.md`.
