-- 044 — signups: the website sign-up list, moved into thetafel-prod.
--
-- Until now app/api/signup wrote this list to a separate Supabase project (thetafel-website). When
-- Supabase paused that project, every sign-up on the website failed. The list now lives next to the
-- accounts. app/api/signup writes it through lib/auth/saveSignupLead.ts; a failed insert is logged
-- and never blocks the sign-up.
--
-- Service role only: RLS on, no policies. The table holds personal data (name, e-mail, phone) and is
-- never read by the browser. Retention: at most 2 years after the last contact (privacy policy).

create table if not exists public.signups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  naam text not null,
  email text not null check (email = lower(email)),
  telefoon text,
  restaurant text not null,
  stad text not null,
  bron text not null default 'website',
  locale text not null default 'nl' check (locale in ('nl', 'en'))
);

create index if not exists signups_email_idx on public.signups (email);
create index if not exists signups_created_at_idx on public.signups (created_at desc);

comment on table public.signups is
  'Website sign-up form leads. Written by /api/signup. Service role only. Keep at most 2 years after last contact.';

alter table public.signups enable row level security;
-- No policies on purpose: only the service role (which bypasses RLS) reads or writes this table.
revoke all on table public.signups from anon, authenticated;
