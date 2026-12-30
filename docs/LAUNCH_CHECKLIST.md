# The Tafel — launch checklist (technical record)

> **The live task tracker is the Notion page "The Tafel — Launch Plan"; this file is the technical record.**

Refreshed **27 November 2026** (previous audit: 20 July 2026, now superseded). Production: `https://www.thetafel.nl`,
Vercel project `thetafel-website` on the **TheTafel** Pro team (`the-tafel`), database Supabase `thetafel-prod`
(`ipjzrprddlsxjsiiozgh`, Frankfurt). Source audit: `STATUS_REPORT.md` (24 Nov) and `INVESTIGATE3_REPORT.md` (27 Nov).

---

## Open — must happen before the first paying restaurant

These are all **outside the code** (accounts, money, legal, DNS, app stores). Owner in brackets.

| # | Item | Why it blocks | Owner |
|---|---|---|---|
| 1 | **Mollie live key in production.** Evidence (INVESTIGATE-3 Q2) says `MOLLIE_API_KEY` is a *test* key: recurring charges get no invoice number, which only live payments receive. Confirm in Vercel (the variable is Sensitive, it cannot be read back) or in Mollie's Live/Test view; swap to the live key. Decide what happens to subscriptions created in test mode (test mandates do not carry over). | Restaurants are not actually being charged | Ankur |
| 2 | **Mollie application fee allowed in live mode** for our Connect app (Mollie dashboard). | Every online order with the 5% fee would be refused | Ankur |
| 3 | **One real live payment run**: a restaurant connects Mollie fresh → deposit booking → takeaway order paid online (5% fee) → refund, small amounts. Online guest payments have never succeeded in production (all 7 attempts failed: no Mollie connection). | Proves the money path end to end | Ankur + a test restaurant |
| 4 | **Restaurants reconnect Mollie** (OTS never finished; Babbels/Wings connected before refund permission existed). Until then the app hides online payment for them (LAUNCH-4). | Online payment + refunds | Restaurant owners |
| 5 | **Dutch lawyer sign-off** on terms v1.1, DPA v1.0 and the privacy policy. The privacy policy changed on 30 Dec 2026: new parts on the app, crash reports, notifications and account deletion, and Resend, Vercel and Upstash are now named as US companies. Ask the lawyer to check those parts, and whether a processor agreement is in place with every company listed in §5. | Legal | Deepak |
| 6 | **DMARC record** for `thetafel.nl`. SPF + DKIM are in place (Resend accepts our sends — it refuses unverified domains). | Deliverability as volume grows | Ankur (DNS) |
| 7 | **Resend webhook** for bounces/complaints: add endpoint `https://www.thetafel.nl/api/webhooks/resend` (events `email.bounced`, `email.complained`), paste its signing secret into Vercel as `RESEND_WEBHOOK_SECRET` (Production, Sensitive). Code shipped in LAUNCH-5. | Without the secret the endpoint answers 500 and nothing is suppressed | Ankur |
| 8 | **WhatsApp template approval** (Meta). Off by default; email works without it. `WHATSAPP_*` env vars are not set. | Only for WhatsApp notifications | Deepak |
| 9 | **KVK name check** with the live KVK key during a real onboarding (the base URL already points at the production API). | Onboarding step 1 | Ankur |
| 10 | **Mobile app store items.** Forms in both consoles, reviewer demo account, screenshots and descriptions. Links for the forms: privacy policy `https://www.thetafel.nl/privacybeleid`, account deletion (Google Data safety) `https://www.thetafel.nl/privacybeleid#account-verwijderen`. Uploads: `eas.json` sends Android builds to Google Play's internal test track as a draft; it needs a Google service account key in Expo, and Google wants the very first build uploaded by hand. iPhone uploads need an App Store Connect API key in Expo plus `submit.production.ios.ascAppId` (the number App Store Connect shows once the app exists there). | App Store / Play review | Ankur |
| 11 | **App updates.** Merges to `main` update only the test app (`deploy-preview.yml`). The store apps are updated by starting the workflow `deploy-production.yml` by hand, after testing. A change to native code needs a new store build instead. | Restaurants on the store app get fixes only this way | Ankur |

## Open — worth doing soon (not blocking)

- **Apex redirect is 307** (`thetafel.nl` → `www`), not a permanent 308. Change in Vercel → Domains.
- **Old deployment URLs**: Deployment Protection is now on for `*.vercel.app` (done by Claude chat); verify no
  pre-transfer hobby deployment of Next.js 16.4.0 is still reachable.
- **Lint**: 45 errors / 32 warnings, all in real source (mostly React hook patterns). Separate unit.
- **`zod` high advisory** (fix is a 3 → 4 major upgrade). Separate unit.
- **English restaurant pages**: canonical points at the Dutch URL (by design for restaurant pages); marketing pages
  self-canonicalise. Decide if restaurant pages should match.
- **`.env.local` on the dev laptop** contains a plain-text Zoho mailbox password (lines 52–55). Move it to a password
  manager.
- **Migration file 040** (`040_set_updated_at_search_path`, applied by Claude chat on 28 Nov) is not in
  `supabase/migrations/` — add it so the repo matches the database.

---

## Done since the July audit

### LAUNCH-1 — security patch and clean-up (24 Nov)
- Next.js **16.4.0 → 16.4.6** (critical RCE advisories in image optimisation and `use cache`); build passes.
- Contract and terms **v1.1** shipped (KOR wording, 5% fee); dev pages `/onboarding/dev-stepframe` and
  `/dashboard/_sandbox` removed; lint ignores for Playwright output; `database.types.ts` saved as UTF-8.
- Production moved to the **TheTafel Pro team** after the hobby team was blocked (26 Nov).

### LAUNCH-2 / 2b — honest copy, email, SEO, branded errors (26 Nov)
- Pricing copy matches reality: no commission on **reservations**, **5% on online orders**, cancel any month.
- Support/reply address is **`hello@thetafel.nl`** everywhere (`hallo@` is only the sending address); every email
  without its own reply-to replies to `hello@`. Guest emails no longer BCC the team inbox.
- English pages are `lang="en"` with English title/description and hreflang alternates.
- Branded NL/EN 404 and error pages (Sentry-reported), `noindex`; the `/admin` 404 still looks like any other 404.

### LAUNCH-3 — secrets and signup (27 Nov)
- The signup route no longer logs magic login links / tokens.
- Signup duplicate check is an exact lookup (`auth_user_exists`, migration 038) — no 50-user limit.
- Root cause of the failed guest payments found: restaurants without a working Mollie connection (setup, not a bug).

### LAUNCH-4 — payment guard and account deletion (27–28 Nov)
- **Online payment is offered only when the restaurant's Mollie connection works** (one rule, UI + API): QR hides
  "pay now", takeaway shows "Online bestellen is tijdelijk niet beschikbaar", deposits are skipped; the dashboard shows
  the Mollie alert.
- **Owner self-service account deletion** (NL/EN) with blocking conditions, offline-first order, Mollie disconnect,
  invoice retention and a confirmation page; migration 039 (FK rules) applied.

### LAUNCH-5 — email bounces and breach procedure (28 Nov)
- Resend **bounce/complaint webhook** and **suppression list** (migration 041): hard bounces and spam complaints are
  never emailed again; Settings → Business warns when the contact address bounces.
- **`docs/RUNBOOK_DATA_BREACH.md`** — the procedure behind the DPA's 48-hour promise.

### Earlier work that the July list still showed as open (now verified done)
- **Dashboard** fully built (bookings, orders, tabs incl. settlement, guests, menu, analytics, share, 13 settings pages).
- **Content-Security-Policy** enforced (`lib/security/headers.ts`).
- **Sentry** error monitoring wired (source maps uploaded at build) — see `docs/RUNBOOK_MONITORING.md`.
- **Scheduled jobs** run (booking reminders, billing lifecycle) via Supabase `pg_net` + `verify_cron_secret`
  (migration 028).
- **Kill switches** `ordering_paused` / `bookings_paused` (`docs/RUNBOOK_KILL_SWITCH.md`, also in `/admin`).
- **5% platform fee** ledger and owner fee statements (`docs/FEE_RULE.md`); KOR: no VAT on The Tafel's own billing.
- **Environment variables** are now listed (Vercel CLI works, `--scope the-tafel`). Present in Production: Mollie
  (API key, client id/secret, redirect URI), KVK, Resend, Turnstile, Upstash, both Supabase projects, Sentry,
  `QR_BASE_URL`, `CRON_SECRET`, Plausible. Not present: `MOLLIE_WEBHOOK_SIGNING_SECRET` (not needed for current flows,
  see INVESTIGATE-3 Q1), `WHATSAPP_*`, `EXPO_ACCESS_TOKEN` (optional), `NEXT_PUBLIC_SITE_URL` (not needed in
  production), `RESEND_WEBHOOK_SECRET` (item 7 above).

---

## How to re-check

```bash
npx tsc --noEmit                 # 0 errors
npx eslint .                     # baseline 45 errors / 32 warnings
npx next build                   # must succeed
npm audit --omit=dev             # no critical; zod high is known
# unit specs (pure logic, no DB): run from PowerShell in B:\dev\thetafel-website (drive-letter quirk)
npx playwright test -c <config with testDir tests/e2e/unit>
vercel env ls production --scope the-tafel   # names only
curl -s -o /dev/null -w "%{http_code}" https://www.thetafel.nl/api/health   # 200
```

Run named E2E specs only (they use the shared `_e2e_test_restaurant` on the production database); never the full suite
without a reason.
