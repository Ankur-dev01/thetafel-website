// GET /api/dashboard/billing/fees/export?month=YYYY-MM&locale=nl|en   (settings.billing.fees: owner only)
// CSV of the platform fee ledger for one month. Same style as the guest export.

import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { resolveFeatureContext, NO_STORE } from '@/lib/dashboard/guests/guard'
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit'
import { loadMonthFees } from '@/lib/fees/query'
import { buildFeeCsv, type FeeCsvLabels } from '@/lib/fees/csv'
import { amsterdamMonthOf, MONTH_RE } from '@/lib/fees/summary'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const LABELS: Record<'nl' | 'en', FeeCsvLabels> = {
  nl: {
    date: 'Datum', order: 'Bestelling', base: 'Bestelbedrag (EUR)', fee: 'Kosten (EUR)', credited: 'Gecrediteerd (EUR)', status: 'Status',
    statuses: { collected: 'Ingehouden', owed_to_restaurant: 'Gecrediteerd', reversed: 'Teruggedraaid', partially_reversed: 'Deels gecrediteerd' },
  },
  en: {
    date: 'Date', order: 'Order', base: 'Order amount (EUR)', fee: 'Fee (EUR)', credited: 'Credited back (EUR)', status: 'Status',
    statuses: { collected: 'Collected', owed_to_restaurant: 'Credited back', reversed: 'Reversed', partially_reversed: 'Partly credited back' },
  },
}

export async function GET(req: NextRequest) {
  const resolved = await resolveFeatureContext('settings.billing.fees', 'starter')
  if (!resolved.ok) return resolved.response
  const { restaurantId, staff } = resolved.ctx

  const rawMonth = req.nextUrl.searchParams.get('month') ?? amsterdamMonthOf(new Date())
  if (!MONTH_RE.test(rawMonth)) {
    return NextResponse.json({ ok: false, code: 'invalid_month' }, { status: 400, headers: NO_STORE })
  }
  const locale: 'nl' | 'en' = req.nextUrl.searchParams.get('locale') === 'en' ? 'en' : 'nl'

  const admin = await createSupabaseServerClientAdmin()
  const { rows } = await loadMonthFees(admin, restaurantId, rawMonth)
  const csv = buildFeeCsv(rows, rawMonth, LABELS[locale])

  await dashboardAudit({
    restaurantId,
    staffId: staff.id,
    eventType: 'fees.exported',
    eventData: { month: rawMonth, rows: rows.length },
  })

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="transactiekosten-${rawMonth}.csv"`,
      'X-Row-Count': String(rows.length),
      'Access-Control-Expose-Headers': 'X-Row-Count, Content-Disposition',
      'Cache-Control': 'private, no-store',
    },
  })
}
