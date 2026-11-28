-- 041 — email_suppressions: addresses we must stop emailing (LAUNCH-5 U1).
--
-- Filled by the Resend webhook (app/api/webhooks/resend): a HARD bounce (Resend bounce type
-- 'Permanent') or a spam complaint adds/refreshes the address. Soft bounces are never stored.
-- Every sender (lib/consumer/email/send.ts and the direct Resend sends) checks this table and skips a
-- suppressed address. Saving a changed contact address in Settings → Business removes that address.
--
-- Service role only: RLS on, no policies. The table holds email addresses (personal data) and is
-- never read by the browser.
-- (040 was applied separately by Claude chat: 040_set_updated_at_search_path.)

do $$ begin
  create type public.email_suppression_reason as enum ('hard_bounce', 'complaint');
exception when duplicate_object then null; end $$;

create table if not exists public.email_suppressions (
  id uuid primary key default gen_random_uuid(),
  email_lower text not null unique check (email_lower = lower(email_lower) and position('@' in email_lower) > 1),
  reason public.email_suppression_reason not null,
  first_seen_at timestamptz not null default now(),
  last_event_at timestamptz not null default now(),
  resend_email_id text
);

comment on table public.email_suppressions is
  'LAUNCH-5: addresses that hard-bounced or complained (Resend webhook). Senders skip them. Service role only.';

alter table public.email_suppressions enable row level security;
-- No policies on purpose: only the service role (which bypasses RLS) reads or writes this table.
revoke all on table public.email_suppressions from anon, authenticated;
