-- 034: restaurant slug history. Applied via Supabase MCP 2026-10-08. Do not re-run.
--
-- When a restaurant's public slug changes (readable-slug backfill, go-live, owner
-- edit) the OLD slug is kept here so links already sent or printed keep working:
-- public routes look a missing slug up here and 308-redirect to the new one.
-- RLS is enabled with NO policies: service-role access only.

create table if not exists public.restaurant_slug_history (
  old_slug      text primary key,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  created_at    timestamptz not null default now()
);

create index if not exists restaurant_slug_history_restaurant_id_idx
  on public.restaurant_slug_history (restaurant_id);

alter table public.restaurant_slug_history enable row level security;
revoke all on public.restaurant_slug_history from anon, authenticated;
grant all on public.restaurant_slug_history to service_role;
