-- 035: staff push tokens. Applied via Supabase MCP 2026-10-08. Do not re-run.
--
-- One row per Expo push token the staff app registers after login. The server
-- sends a push (lib/push/send.ts) when a new order or booking arrives.
-- RLS is enabled with NO policies: service-role access only.

create table if not exists public.staff_push_tokens (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  expo_token    text not null unique,
  platform      text not null check (platform in ('ios', 'android')),
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);

create index if not exists staff_push_tokens_restaurant_id_idx
  on public.staff_push_tokens (restaurant_id);

alter table public.staff_push_tokens enable row level security;
revoke all on public.staff_push_tokens from anon, authenticated;
grant all on public.staff_push_tokens to service_role;
