-- Applied via Supabase MCP 2026-10-08. Do not re-run.
--
-- 036: internal admin panel (/admin).
--   platform_admins   who may open /admin (checked server-side with the service role on every
--                     admin page and API route; TOTP/aal2 is enforced on top by the app).
--   admin_audit_logs  every admin view and action (who, what, which restaurant, details).
-- RLS is enabled with NO policies on both: reachable only with the service-role key.

create table if not exists public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  note       text
);

create table if not exists public.admin_audit_logs (
  id            uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references auth.users(id),
  action        text not null,
  restaurant_id uuid references public.restaurants(id) on delete set null,
  details       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

create index if not exists admin_audit_logs_created_at_idx
  on public.admin_audit_logs (created_at desc);
create index if not exists admin_audit_logs_restaurant_id_idx
  on public.admin_audit_logs (restaurant_id);

alter table public.platform_admins enable row level security;
alter table public.admin_audit_logs enable row level security;
revoke all on public.platform_admins from anon, authenticated;
revoke all on public.admin_audit_logs from anon, authenticated;
grant all on public.platform_admins to service_role;
grant all on public.admin_audit_logs to service_role;
