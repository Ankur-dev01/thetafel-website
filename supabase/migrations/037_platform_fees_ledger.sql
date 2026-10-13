-- Applied via Supabase MCP 2026-10-13. Do not re-run.
--
-- platform_fees: one row per paid payment intent that carries The Tafel's 5% platform fee
-- (docs/FEE_RULE.md). RLS enabled, no policies; service_role only.

CREATE TABLE public.platform_fees (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id      uuid NOT NULL REFERENCES public.restaurants(id),
  payment_intent_id  uuid NOT NULL UNIQUE REFERENCES public.payment_intents(id),
  order_id           uuid,
  mollie_payment_id  text,
  base_cents         integer NOT NULL,
  rate_bps           integer NOT NULL DEFAULT 500,
  fee_cents          integer NOT NULL,
  vat_cents          integer NOT NULL DEFAULT 0,
  total_fee_cents    integer NOT NULL,
  currency           text NOT NULL DEFAULT 'EUR',
  status             text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','collected','reversed','partially_reversed','failed','owed_to_restaurant')),
  reversed_cents     integer NOT NULL DEFAULT 0,
  created_at         timestamptz NOT NULL DEFAULT now(),
  collected_at       timestamptz,
  reversed_at        timestamptz,
  details            jsonb NOT NULL DEFAULT '{}'::jsonb
);
ALTER TABLE public.platform_fees ENABLE ROW LEVEL SECURITY;
-- NOTE: columns per the FEE-1 brief; this file is the repo record of the migration applied via MCP.
