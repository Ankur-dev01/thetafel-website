# Runbook: what to do if personal data leaks (data breach)

*For the founders. Plain English. Keep this file open during an incident and work top to bottom.*

## The promise we made (read this first)

Every restaurant signs our data processing agreement (the DPA, `lib/legal/dpa/v1.0`, article 5.7). It says:

> The Tafel will notify the Restaurant **without undue delay, and in any event within 48 hours of becoming aware** of a
> personal data breach affecting personal data processed on behalf of the Restaurant. The notification will include, to
> the extent then known: the nature of the breach; the categories and approximate number of data subjects and records
> affected; the likely consequences; and the measures taken or proposed.

(Dutch version, article 5.7: "zonder onredelijke vertraging en in elk geval binnen **48 uur** na kennisname".)

So the clock starts **the moment any of us knows**, not when we are sure of every detail. Telling a restaurant
"this is what we know so far, more follows" within 48 hours keeps the promise. Waiting for the full picture does not.

Separately, the law (GDPR article 33) may require a report to the Dutch regulator, the **Autoriteit Persoonsgegevens
(AP)**, within **72 hours**. See "Who decides" below.

## What counts as a breach

A breach is any time personal data (guest names, emails, phone numbers, allergies, bookings, orders, restaurant owners'
details) is **seen, copied, changed or lost** by someone who should not have it, **or becomes unavailable**. It does not
matter whether it was an attack or a mistake.

Examples specific to The Tafel:

| What happened | Why it is a breach |
|---|---|
| The **Supabase service key** (`SUPABASE_PROD_SERVICE_ROLE_KEY`) is leaked: pasted in a chat, committed to GitHub, shown in a screenshot | That key can read and change **everything** in the database, bypassing all protections |
| A **magic login link** is leaked: a guest's "manage your booking" link, or a restaurant's activation link forwarded or posted | Whoever opens it can see or change that booking, or log in as that restaurant |
| **One restaurant sees another restaurant's guests** in the dashboard or the mobile app (a bug) | Guests' data reached a business they never gave it to |
| A **laptop is lost or stolen** with the code folder on it | `.env.local` on that laptop holds live keys (Supabase, Mollie, Resend, KVK…) — treat every key in it as leaked |
| An email with guest data is sent to the **wrong person** (wrong restaurant, wrong guest) | Personal data reached someone who should not have it |
| The database is **deleted or unreachable for a long time** and data cannot be restored | Loss of availability is also a breach |

**Not sure? Treat it as a breach.** It is always fine to stand down later.

## The first hour: stop it getting worse (contain)

Write down the time you first knew. Then, in this order:

### 1. Stop new damage with the kill switches (if guests are at risk right now)

Admin panel `/admin` → the switches at the top, or the SQL in `docs/RUNBOOK_KILL_SWITCH.md`:

- `ordering_paused` — no new QR or takeaway orders.
- `bookings_paused` — no new bookings or deposits.

They take effect within about 15 seconds. To take **one** restaurant offline instead, pause it from its admin page.

### 2. Rotate (replace) every key that may be exposed

"Rotate" means: create a new key at the provider, paste it into Vercel, redeploy, then **delete the old key** so it stops
working. Vercel: project `thetafel-website` (team **TheTafel**) → Settings → Environment Variables → Production. After
changing variables: Deployments → latest → Redeploy.

| Key (Vercel variable name) | Where to make a new one | Notes |
|---|---|---|
| `SUPABASE_PROD_SERVICE_ROLE_KEY` | Supabase → project **thetafel-prod** → Project Settings → API keys | The most dangerous key. Rotate first if in doubt. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → project **thetafel-website** (old, paused) → API keys | No longer used by the site. Holds the website signup list from before 30 Dec 2026; newer signups are in `public.signups` in thetafel-prod. |
| `RESEND_API_KEY` | resend.com → API Keys | Someone could send email as The Tafel. |
| `RESEND_WEBHOOK_SECRET` | resend.com → Webhooks → our endpoint → rotate signing secret | Lets someone fake bounce reports. |
| `MOLLIE_API_KEY` | Mollie dashboard → Developers → API keys | Our own subscription billing. |
| `MOLLIE_CLIENT_SECRET` | Mollie dashboard → Developers → Apps → our app | The Connect app that acts for restaurants. |
| Restaurants' Mollie connections | Mollie dashboard (our app) | If the **database** leaked, the restaurants' Mollie tokens leaked with it: ask each restaurant to disconnect and reconnect Mollie (or revoke from our app). |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash console → the database → REST API | Rate-limiting store. |
| `TURNSTILE_SECRET_KEY` | Cloudflare → Turnstile → our site → Rotate secret | Bot protection. |
| `KVK_API_KEY` | KVK developer portal | Company lookups. |
| `CRON_SECRET` | Supabase Vault (secret used by `verify_cron_secret`) and Vercel | Protects the scheduled jobs. |
| `SENTRY_AUTH_TOKEN` | sentry.io → Settings → Auth Tokens | Build-time only, lower risk. |

**Lost laptop:** rotate **everything** in the table, change the Zoho mailbox password, and sign that laptop out of
GitHub, Vercel, Supabase, Mollie and Resend (each site has "sign out of all sessions" / active sessions).

### 3. Close the specific hole

- **Leaked magic link:** expire it. The links live in the `magic_links` table; ask Ankur to set it expired, or cancel and
  re-create the booking. A leaked **restaurant** login link: delete the user's sessions in Supabase → Authentication.
- **One restaurant sees another's data:** take the affected feature down (kill switch, or roll back the last deployment in
  Vercel → Deployments → previous → Promote), then fix.
- **Wrong email sent:** ask the recipient in writing to delete it and confirm.

### 4. Preserve evidence (before it disappears)

Logs do not live long. **Vercel runtime logs are kept for only about 24 hours** on our plan, so export or screenshot them
first:

- **Vercel**: project → Logs (filter on the time window) — copy/export the relevant lines.
- **Supabase**: thetafel-prod → Logs (API, Auth, Postgres) — export the window.
- **Our own audit trail** (kept in the database, does not expire): `audit_logs`, `consumer_audit_logs`,
  `dashboard_audit_logs`, `admin_audit_logs` — Ankur exports the rows for the time window and the affected restaurant(s).
- Screenshots of anything a reporter sent you, with times.

Store everything in one private folder named `breach-YYYY-MM-DD`. Do not delete anything, even after the fix.

## Who decides

| Role | Person | Does |
|---|---|---|
| Technical lead | **Ankur** | Contains the breach, rotates keys, finds out what was exposed and how many people, writes the facts down |
| Notifications | **Deepak** | Sends the 48-hour notice to every affected restaurant, and — where required — reports to the **Autoriteit Persoonsgegevens** within **72 hours** (autoriteitpersoonsgegevens.nl → "Datalek melden") |

**Does it need an AP report?** Yes, unless the breach is *unlikely to result in a risk* to people (for example a leaked key
that was rotated within minutes, with logs showing it was never used). Guest contact details, allergies, or anything
that allows fraud or embarrassment: report. When in doubt, report — a report can be updated later. The restaurants are
the "controllers" of their guests' data; they may also have to report and inform their guests, which is why our notice
to them must come quickly.

## The 48-hour notice to restaurants

Send from **hello@thetafel.nl** to each affected restaurant's owner/contact address. Fill in the brackets. Send what you
know; say what you do not know yet; promise an update.

### Dutch

> **Onderwerp:** Belangrijk: melding datalek bij The Tafel
>
> Beste [naam restaurant],
>
> Op grond van artikel 5.7 van onze verwerkersovereenkomst informeren wij u over een inbreuk in verband met
> persoonsgegevens die wij namens u verwerken.
>
> **Wat er is gebeurd:** [korte, feitelijke omschrijving]. Wij hebben dit ontdekt op [datum, tijd].
>
> **Welke gegevens en hoeveel personen:** [bijv. naam, e-mailadres en telefoonnummer van ongeveer N gasten; N boekingen].
> [Of: dit onderzoeken wij nog.]
>
> **Mogelijke gevolgen:** [bijv. gasten kunnen ongewenste e-mails of phishing ontvangen].
>
> **Wat wij hebben gedaan:** [bijv. de toegang direct afgesloten, alle sleutels vervangen, …].
> **Wat wij nog doen:** [bijv. verder onderzoek, melding bij de Autoriteit Persoonsgegevens op [datum]].
>
> **Wat u kunt doen:** als verwerkingsverantwoordelijke beoordeelt u of u dit moet melden bij de Autoriteit
> Persoonsgegevens en of u uw gasten moet informeren. Wij helpen u daar graag bij.
>
> Wij sturen u een update op of vóór [datum]. Vragen? Antwoord op deze e-mail of bel [telefoonnummer].
>
> Met vriendelijke groet,
> [naam], The Tafel — hello@thetafel.nl

### English

> **Subject:** Important: personal data breach notice from The Tafel
>
> Dear [restaurant name],
>
> Under clause 5.7 of our Data Processing Agreement we are notifying you of a breach involving personal data we process
> on your behalf.
>
> **What happened:** [short, factual description]. We became aware of it on [date, time].
>
> **Which data and how many people:** [e.g. name, email address and phone number of about N guests; N bookings].
> [Or: we are still investigating this.]
>
> **Likely consequences:** [e.g. guests may receive unwanted emails or phishing attempts].
>
> **What we have done:** [e.g. closed the access immediately, replaced all keys, …].
> **What we are still doing:** [e.g. further investigation; reporting to the Dutch Data Protection Authority on [date]].
>
> **What you can do:** as the controller, you decide whether you must report this to the Autoriteit Persoonsgegevens
> and whether to inform your guests. We are happy to help.
>
> We will send you an update on or before [date]. Questions? Reply to this email or call [phone number].
>
> Kind regards,
> [name], The Tafel — hello@thetafel.nl

## Afterwards: the incident log (fill in for every breach, even small ones)

Copy this table into the `breach-YYYY-MM-DD` folder and fill it in. The law requires us to keep a record of **every**
breach, including the ones we did not have to report.

| Item | Answer |
|---|---|
| Date and time we first knew | |
| Who noticed, and how | |
| What happened (facts only) | |
| Data affected (which fields) | |
| Number of people / records (estimate) | |
| Restaurants affected | |
| Contained at (date, time) — what was done | |
| Keys rotated (which, when) | |
| Restaurants notified at (date, time) — within 48 h? | |
| AP report needed? Why / why not | |
| AP reported at (date, time), reference number | |
| Guests informed (by whom, when), if applicable | |
| Root cause | |
| What we changed so it cannot happen again | |
| Evidence folder location | |

## Related runbooks

- `docs/RUNBOOK_KILL_SWITCH.md` — the two platform switches.
- `docs/RUNBOOK_MONITORING.md` — Sentry and uptime alerts (how we usually find out).
