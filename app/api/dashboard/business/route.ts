// app/api/dashboard/business/route.ts
//
// POST /api/dashboard/business
// Body: BusinessPayload (see lib/dashboard/settings/businessValidation.ts)
//
// Owner-only (see lib/dashboard/permissions.ts's stub `can()` — every
// action is owner-only until D8.2 ships the real per-role matrix, so
// gating on 'settings.business.edit' via resolveMenuMutationContext is
// already sufficient; no extra role check needed here).
//
// BTW-2: the backfill mechanism for the 5 pre-BTW-1 live restaurants
// whose btw_number is NULL, plus the first dashboard surface for the
// commercial-identity fields (display_name, trade_name, contact_phone,
// contact_email, website, cuisine_type) that were only ever set once,
// during onboarding, and never resurfaced.

import { suppressionToClearOnSave } from '@/lib/email/resendWebhook';
import { removeSuppression } from '@/lib/email/suppressionStore';
import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit';
import { invalidateConsumerPage } from '@/lib/consumer/cache';
import { resolveMenuMutationContext } from '@/lib/dashboard/menu/resolveMenuMutationContext';
import { resolveFeatureContext } from '@/lib/dashboard/guests/guard';
import {
  parseBusinessPayload,
  validateBusinessPayload,
  type BusinessPayload,
} from '@/lib/dashboard/settings/businessValidation';
import { isUniqueViolationOnColumn } from '@/lib/db/postgresErrors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

const WRITE_COLUMNS = [
  'display_name',
  'trade_name',
  'btw_number',
  'contact_phone',
  'contact_email',
  'website',
  'cuisine_type',
] as const satisfies readonly (keyof BusinessPayload)[];

type CurrentRow = Record<(typeof WRITE_COLUMNS)[number], unknown>;

// GET: the same fields the website's Business page shows — editable commercial
// fields plus the read-only legal identity. Owner-only (settings.business.edit).
export async function GET() {
  const resolved = await resolveFeatureContext('settings.business.edit', 'starter', { write: false });
  if (!resolved.ok) return resolved.response;
  const admin = await createSupabaseServerClientAdmin();
  const { data: r, error } = await admin
    .from('restaurants')
    .select(
      'display_name, trade_name, btw_number, contact_phone, contact_email, website, cuisine_type, kvk_number, legal_name, legal_form, sbi_code, legal_address_street, legal_address_house_number, legal_address_house_letter, legal_address_house_number_addition, legal_address_postcode, legal_address_city',
    )
    .eq('id', resolved.ctx.restaurantId)
    .maybeSingle();
  if (error || !r) {
    return NextResponse.json({ ok: false, code: 'db_error' }, { status: 500, headers: NO_STORE });
  }
  const legalAddress =
    [
      [r.legal_address_street, r.legal_address_house_number, r.legal_address_house_letter, r.legal_address_house_number_addition]
        .filter(Boolean)
        .join(' '),
      [r.legal_address_postcode, r.legal_address_city].filter(Boolean).join(' '),
    ]
      .filter(Boolean)
      .join(', ') || null;
  return NextResponse.json(
    {
      editable: {
        display_name: r.display_name ?? '',
        trade_name: r.trade_name ?? '',
        btw_number: r.btw_number ?? '',
        contact_phone: r.contact_phone ?? '',
        contact_email: r.contact_email ?? '',
        website: r.website ?? '',
        cuisine_type: r.cuisine_type ?? '',
      },
      read_only: {
        kvk_number: r.kvk_number ?? null,
        legal_name: r.legal_name ?? null,
        legal_form: r.legal_form ?? null,
        sbi_code: r.sbi_code ?? null,
        legal_address: legalAddress,
      },
    },
    { status: 200, headers: NO_STORE },
  );
}

export async function POST(req: NextRequest) {
  const resolved = await resolveMenuMutationContext('settings.business.edit');
  if (!resolved.ok) return resolved.response;
  const { restaurant, staff } = resolved.ctx;

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ ok: false, code: 'invalid_body' }, { status: 400, headers: NO_STORE });
  }

  const payload = parseBusinessPayload(rawBody);
  if (!payload) {
    return NextResponse.json({ ok: false, code: 'invalid_body' }, { status: 400, headers: NO_STORE });
  }

  const validationError = validateBusinessPayload(payload);
  if (validationError) {
    return NextResponse.json({ ok: false, ...validationError }, { status: 400, headers: NO_STORE });
  }

  const admin = await createSupabaseServerClientAdmin();

  const { data: current, error: loadError } = await admin
    .from('restaurants')
    .select('display_name, trade_name, btw_number, contact_phone, contact_email, website, cuisine_type')
    .eq('id', restaurant.id)
    .single<CurrentRow>();
  if (loadError || !current) {
    console.error('[dashboard/business] current row load failed', loadError);
    return NextResponse.json({ ok: false, code: 'db_error' }, { status: 500, headers: NO_STORE });
  }

  const update: Record<string, unknown> = {};
  const fieldsChanged: string[] = [];
  for (const column of WRITE_COLUMNS) {
    update[column] = payload[column];
    if ((current as Record<string, unknown>)[column] !== payload[column]) {
      fieldsChanged.push(column);
    }
  }

  const { error: updateError } = await admin.from('restaurants').update(update).eq('id', restaurant.id);
  if (updateError) {
    if (isUniqueViolationOnColumn(updateError, 'btw_number')) {
      return NextResponse.json(
        { ok: false, code: 'btw_already_linked', message: 'This BTW number is already linked to another restaurant.' },
        { status: 409, headers: NO_STORE },
      );
    }
    console.error('[dashboard/business] update failed', updateError);
    return NextResponse.json({ ok: false, code: 'db_error' }, { status: 500, headers: NO_STORE });
  }

  // LAUNCH-5: a changed contact address is a deliberate choice — clear its suppression (if any).
  const toClear = suppressionToClearOnSave(current.contact_email as string | null, payload.contact_email as string | null);
  if (toClear) await removeSuppression(toClear);

  await dashboardAudit({
    restaurantId: restaurant.id,
    staffId: staff.id,
    eventType: 'settings.business.edit',
    eventData: { fields_changed: fieldsChanged },
  });

  invalidateConsumerPage(restaurant.slug);

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
}
