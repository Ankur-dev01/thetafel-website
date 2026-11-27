-- 039 — Make self-service account deletion possible (LAUNCH-4 U2).
--
-- Deleting a restaurant account soft-deletes the restaurant (the row, invoices, payments, platform
-- fees and guest history are KEPT — Dutch 7-year fiscal retention), removes its staff memberships and
-- deletes the owner's (and orphaned staff's) login accounts. Today that is blocked by foreign keys
-- that RESTRICT / NO ACTION on the deleted parent:
--
--   auth.users  <- restaurants.user_id            RESTRICT, NOT NULL  (kept restaurant row blocks it)
--   auth.users  <- audit_logs.actor_user_id       NO ACTION           (known "Database error deleting user")
--   auth.users  <- table_sessions.closed_by_user_id, review_tasks.approved_by / assigned_to   NO ACTION
--   restaurant_staff <- bookings.attended_marked_by, dashboard_audit_logs.staff_id,
--                       guest_notes.updated_by, orders.cancelled_by_staff, restaurant_staff.invited_by,
--                       restaurants.paused_by, tabs.closed_by                                  NO ACTION
--   restaurant_staff <- staff_invites.invited_by                                    NO ACTION, NOT NULL
--
-- Each becomes ON DELETE SET NULL: history rows stay, only the "who" pointer is cleared. Pending
-- invites sent by a removed staff member are deleted with them (CASCADE) — an invite from a member
-- who no longer exists cannot be accepted meaningfully.
-- admin_audit_logs.admin_user_id is deliberately left alone: platform admin logins are never deleted
-- by this flow.
--
-- Only constraint changes and one DROP NOT NULL; no data is modified.

begin;

-- restaurants.user_id: a soft-deleted restaurant outlives its owner's login.
alter table public.restaurants alter column user_id drop not null;
alter table public.restaurants drop constraint restaurants_user_id_fkey;
alter table public.restaurants add constraint restaurants_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

alter table public.audit_logs drop constraint audit_logs_actor_user_id_fkey;
alter table public.audit_logs add constraint audit_logs_actor_user_id_fkey
  foreign key (actor_user_id) references auth.users(id) on delete set null;

alter table public.table_sessions drop constraint table_sessions_closed_by_user_id_fkey;
alter table public.table_sessions add constraint table_sessions_closed_by_user_id_fkey
  foreign key (closed_by_user_id) references auth.users(id) on delete set null;

alter table public.review_tasks drop constraint review_tasks_approved_by_fkey;
alter table public.review_tasks add constraint review_tasks_approved_by_fkey
  foreign key (approved_by) references auth.users(id) on delete set null;

alter table public.review_tasks drop constraint review_tasks_assigned_to_fkey;
alter table public.review_tasks add constraint review_tasks_assigned_to_fkey
  foreign key (assigned_to) references auth.users(id) on delete set null;

-- References to restaurant_staff.id (a removed membership must not block, nor erase history).
-- Constraint names are looked up, not assumed.
do $$
declare
  r record;
begin
  for r in
    select con.conname, con.conrelid::regclass as tbl, a.attname as col, con.confdeltype
    from pg_constraint con
    join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
    where con.contype = 'f'
      and con.confrelid = 'public.restaurant_staff'::regclass
      and (con.conrelid, a.attname) in (
        ('public.bookings'::regclass, 'attended_marked_by'),
        ('public.dashboard_audit_logs'::regclass, 'staff_id'),
        ('public.guest_notes'::regclass, 'updated_by'),
        ('public.orders'::regclass, 'cancelled_by_staff'),
        ('public.restaurant_staff'::regclass, 'invited_by'),
        ('public.restaurants'::regclass, 'paused_by'),
        ('public.tabs'::regclass, 'closed_by'),
        ('public.staff_invites'::regclass, 'invited_by')
      )
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    execute format(
      'alter table %s add constraint %I foreign key (%I) references public.restaurant_staff(id) on delete %s',
      r.tbl, r.conname, r.col,
      case when r.tbl = 'public.staff_invites'::regclass then 'cascade' else 'set null' end
    );
  end loop;
end
$$;

commit;
