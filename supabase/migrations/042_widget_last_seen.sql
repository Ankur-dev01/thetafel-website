-- 042 — website widget "installed" check.
--
-- public/widget.js (the Tafel widget restaurants paste on their own website) sends one small
-- beacon per visitor per day to POST /api/v1/public/{slug}/widget with the website's host name.
-- The route (service role) stores the last host and time here, throttled, and the dashboard's
-- Share page shows "Installed on <host>, last seen <time>". No visitor data is stored: only the
-- restaurant's own website host name.
--
-- Columns on restaurants, so the existing RLS policies apply unchanged (owner reads own row).

alter table public.restaurants
  add column if not exists widget_last_seen_at timestamptz,
  add column if not exists widget_last_seen_host text
    check (widget_last_seen_host is null or char_length(widget_last_seen_host) <= 253);

comment on column public.restaurants.widget_last_seen_at is
  'Last time the website widget (public/widget.js) reported in from the restaurant''s website (throttled).';
comment on column public.restaurants.widget_last_seen_host is
  'Host name of the website the widget last reported from, e.g. www.restaurant.nl.';
