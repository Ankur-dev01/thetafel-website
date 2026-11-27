-- 038 — public.auth_user_exists(p_email): exact, case-insensitive check whether a LOGIN account
-- (auth.users) already exists for an email address (LAUNCH-3 U2).
--
-- Replaces the signup route's first-page auth.admin.listUsers() scan, which only saw the first
-- 50 users and silently let duplicates through beyond that.
--
-- Returns only a boolean: no ids, no emails, no user data leave the function.
-- SECURITY DEFINER because auth.users is not readable by the API roles; execution is limited to
-- service_role (the server-side signup route), never anon / authenticated.

create or replace function public.auth_user_exists(p_email text)
  returns boolean
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where lower(u.email) = lower(trim(p_email))
  );
$$;

revoke execute on function public.auth_user_exists(text) from public, anon, authenticated;
grant execute on function public.auth_user_exists(text) to service_role;

comment on function public.auth_user_exists(text) is
  'LAUNCH-3: true when an auth.users row exists for this email (case-insensitive). service_role only.';
