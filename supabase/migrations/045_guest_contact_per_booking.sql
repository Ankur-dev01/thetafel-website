-- 045_guest_contact_per_booking.sql
--
-- `guests` is one global row per e-mail address, shared by all restaurants.
-- Every new booking or takeaway order wrote its name and phone onto that row,
-- so older bookings (also at other restaurants) showed the new name and phone.
--
-- 1. bookings and orders keep their own copy of the contact details the guest
--    gave for that booking or order.
-- 2. A BEFORE INSERT trigger copies any detail the app didn't pass, so rows
--    written by older app code are complete too.
-- 3. anonymise_guest() also clears the copies. It also failed on every call
--    since migration 032: it set guests.loyalty_tier to null, which is
--    NOT NULL. It now resets it to the default.
-- 4. The manage-booking lookup returns the booking's own copy.
--
-- What an older booking showed before it was overwritten is gone; the backfill
-- can only copy the current guest row.
--
-- RLS: no policy changes. The copies are covered by the existing row policies
-- on bookings and orders (own restaurant only).
--
-- Rollback: drop the two triggers and public.fill_guest_contact(), re-run the
-- anonymise_guest() and lookup_booking_by_magic_link() definitions from 032 /
-- the previous version, then drop the six columns.

begin;

alter table public.bookings
  add column if not exists guest_name text,
  add column if not exists guest_phone text,
  add column if not exists guest_email text;

alter table public.orders
  add column if not exists guest_name text,
  add column if not exists guest_phone text,
  add column if not exists guest_email text;

comment on column public.bookings.guest_name is
  'Name given for THIS booking. Never read guests.full_name for display: that row is shared by all restaurants.';
comment on column public.orders.guest_name is
  'Name given for THIS order. Never read guests.full_name for display: that row is shared by all restaurants.';

-- Backfill, without touching updated_at.
alter table public.bookings disable trigger bookings_set_updated_at;
alter table public.orders disable trigger orders_set_updated_at;

update public.bookings b
set guest_name = g.full_name, guest_phone = g.phone, guest_email = g.email
from public.guests g
where g.id = b.guest_id and g.anonymised_at is null and b.guest_name is null;

update public.orders o
set guest_name = g.full_name, guest_phone = g.phone, guest_email = g.email
from public.guests g
where g.id = o.guest_id and g.anonymised_at is null and o.guest_name is null;

alter table public.bookings enable trigger bookings_set_updated_at;
alter table public.orders enable trigger orders_set_updated_at;

create or replace function public.fill_guest_contact()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  g record;
begin
  if new.guest_id is not null
     and (new.guest_name is null or new.guest_phone is null or new.guest_email is null) then
    select full_name, phone, email into g
      from public.guests
     where id = new.guest_id and anonymised_at is null;
    if found then
      new.guest_name := coalesce(new.guest_name, g.full_name);
      new.guest_phone := coalesce(new.guest_phone, g.phone);
      new.guest_email := coalesce(new.guest_email, g.email);
    end if;
  end if;
  return new;
end;
$function$;

revoke all on function public.fill_guest_contact() from public, anon, authenticated;

drop trigger if exists bookings_fill_guest_contact on public.bookings;
create trigger bookings_fill_guest_contact
  before insert on public.bookings
  for each row execute function public.fill_guest_contact();

drop trigger if exists orders_fill_guest_contact on public.orders;
create trigger orders_fill_guest_contact
  before insert on public.orders
  for each row execute function public.fill_guest_contact();

-- Walk-ins are matched on the phone number given at this restaurant.
create index if not exists bookings_restaurant_guest_phone_idx
  on public.bookings (restaurant_id, guest_phone)
  where guest_phone is not null;

CREATE OR REPLACE FUNCTION public.anonymise_guest(p_guest_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_original_email text;
  v_blocking_bookings int;
  v_blocking_orders int;
  v_blocking_payments int;
begin
  select count(*) into v_blocking_bookings
  from bookings
  where guest_id = p_guest_id
    and status in ('pending', 'confirmed')
    and slot_time >= date_trunc('day', now());

  if v_blocking_bookings > 0 then
    return jsonb_build_object('ok', false, 'reason', 'upcoming_booking');
  end if;

  select count(*) into v_blocking_orders
  from orders
  where guest_id = p_guest_id
    and status in ('pending', 'confirmed', 'preparing', 'ready', 'served');

  if v_blocking_orders > 0 then
    return jsonb_build_object('ok', false, 'reason', 'active_order');
  end if;

  select count(*) into v_blocking_payments
  from payment_intents pi
  where pi.status = 'pending'
    and (
      exists (
        select 1 from bookings b
        where b.guest_id = p_guest_id
          and (b.deposit_intent_id = pi.id or b.refund_intent_id = pi.id)
      )
      or exists (
        select 1 from orders o
        where o.guest_id = p_guest_id
          and (o.payment_intent_id = pi.id or o.refund_intent_id = pi.id)
      )
    );

  if v_blocking_payments > 0 then
    return jsonb_build_object('ok', false, 'reason', 'payment_in_flight');
  end if;

  select email into v_original_email from guests where id = p_guest_id;

  if v_original_email is null then
    return jsonb_build_object('ok', false, 'reason', 'guest_not_found');
  end if;

  update guests
  set full_name = 'Deleted user',
      email = 'deleted-' || p_guest_id::text || '@deleted.thetafel.nl',
      phone = '+10000000000',
      marketing_consent = false,
      marketing_consent_at = null,
      loyalty_tier = 'standard',
      anonymised_at = now(),
      updated_at = now()
  where id = p_guest_id;

  update bookings
  set guest_note = null,
      guest_name = null,
      guest_phone = null,
      guest_email = null,
      updated_at = now()
  where guest_id = p_guest_id;

  update orders
  set guest_note = null,
      guest_company_name = null,
      guest_name = null,
      guest_phone = null,
      guest_email = null,
      updated_at = now()
  where guest_id = p_guest_id;

  update order_items oi
  set item_notes = null
  from orders o
  where oi.order_id = o.id
    and o.guest_id = p_guest_id
    and oi.item_notes is not null;

  -- Restaurant-private notes and VIP flags are personal data: hard delete.
  delete from guest_notes where guest_id = p_guest_id;

  delete from magic_links ml
  where ml.guest_id = p_guest_id
     or ml.booking_id in (select id from bookings where guest_id = p_guest_id)
     or ml.order_id in (select id from orders where guest_id = p_guest_id);

  update consumer_audit_logs cal
  set ip_address = null,
      user_agent = null
  where cal.actor_id = p_guest_id
     or cal.booking_id in (select id from bookings where guest_id = p_guest_id)
     or cal.order_id in (select id from orders where guest_id = p_guest_id);

  return jsonb_build_object('ok', true, 'original_email', v_original_email);
end;
$function$;

revoke all on function public.anonymise_guest(uuid) from public, anon, authenticated;
grant execute on function public.anonymise_guest(uuid) to service_role;

create or replace function public.lookup_booking_by_magic_link(p_token text)
 returns table(booking_id uuid, restaurant_id uuid, booking_ref text, slot_time timestamp with time zone, party_size smallint, status booking_status, deposit_amount_cents integer, deposit_currency text, guest_full_name text, guest_email text, guest_phone text, restaurant_display_name text, restaurant_slug text, cancellation_deadline timestamp with time zone)
 language plpgsql
 security definer
 set search_path to 'public', 'extensions'
as $function$
DECLARE v_token_hash TEXT; v_link RECORD;
BEGIN
    v_token_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');
    SELECT * INTO v_link FROM public.magic_links
     WHERE token_hash = v_token_hash
       AND purpose IN ('manage_booking','cancel_booking')
       AND expires_at > now()
       AND (purpose = 'manage_booking' OR consumed_at IS NULL);
    IF NOT FOUND THEN RETURN; END IF;
    UPDATE public.magic_links
       SET consume_count = consume_count + 1,
           consumed_at = CASE WHEN purpose = 'cancel_booking' THEN now() ELSE consumed_at END
     WHERE id = v_link.id;
    RETURN QUERY
    SELECT b.id, b.restaurant_id, b.booking_ref, b.slot_time, b.party_size, b.status,
           b.deposit_amount_cents, b.deposit_currency,
           coalesce(b.guest_name, g.full_name), g.email, coalesce(b.guest_phone, g.phone),
           r.display_name, r.slug,
           b.slot_time - INTERVAL '24 hours'
    FROM public.bookings b
    JOIN public.guests g ON g.id = b.guest_id
    JOIN public.restaurants r ON r.id = b.restaurant_id
    WHERE b.id = v_link.booking_id;
END; $function$;

revoke all on function public.lookup_booking_by_magic_link(text) from public, anon, authenticated;
grant execute on function public.lookup_booking_by_magic_link(text) to service_role;

commit;
