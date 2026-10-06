-- 033: platform-wide kill switches. Applied via Supabase MCP 2026-10-07. Do not re-run.
--
-- One row per switch. RLS is enabled with NO policies, so the table is reachable
-- only with the service-role key (the app reads it through lib/platform/flags.ts).
-- Flip a switch from the Supabase SQL editor — see docs/RUNBOOK_KILL_SWITCH.md.

create table if not exists public.platform_flags (
  key        text primary key,
  enabled    boolean not null default false,
  note       text,
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.platform_flags enable row level security;
revoke all on public.platform_flags from anon, authenticated;
grant all on public.platform_flags to service_role;

insert into public.platform_flags (key, enabled, note) values
  ('ordering_paused', false, 'Kill switch: when true, no new QR or takeaway orders can be created on any restaurant'),
  ('bookings_paused', false, 'Kill switch: when true, no new online bookings can be created on any restaurant')
on conflict (key) do nothing;
