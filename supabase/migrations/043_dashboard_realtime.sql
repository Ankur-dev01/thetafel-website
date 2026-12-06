-- 043_dashboard_realtime.sql
--
-- Live dashboard updates. The website dashboard (Orders, Tabs, Today)
-- subscribes to Supabase Realtime row changes on these tables and re-fetches
-- its payload the moment one arrives, instead of waiting up to 30s for the
-- next poll (e.g. an order marked "preparing" in the kitchen app showed on
-- the owner's laptop 15–30s later).
--
-- Before this migration the supabase_realtime publication held no tables at
-- all, so no change events were sent for anything.
--
-- Security: Realtime postgres_changes delivers a row only to subscribers
-- whose own JWT passes the table's RLS SELECT policies (orders_staff_select,
-- tabs_staff_select, bookings_staff_select and the owner policies). RLS
-- stays enabled on every table; nothing here changes a policy.
--
-- Rollback: alter publication supabase_realtime drop table
--   public.orders, public.tabs, public.bookings;

do $$
declare
  t text;
begin
  foreach t in array array['orders', 'tabs', 'bookings'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
