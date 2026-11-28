-- 040 — Pin search_path on public.set_updated_at() (Supabase security advisor:
-- "function_search_path_mutable"). Applied to production by Claude chat on 28 Nov 2026.
-- The function body only uses now(), which lives in pg_catalog and is always resolvable.

alter function public.set_updated_at() set search_path = '';
