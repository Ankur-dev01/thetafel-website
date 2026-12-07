// GET /api/dashboard/reports/monthly?month=YYYY-MM&format=pdf|xlsx (csv accepted as an old alias of xlsx)&locale=nl|en
// Monthly restaurant report from Insights. Same gate as the Insights page:
// owner + manager ('insights.read'), Plus and up. Revenue lines are Premium only.

import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { resolveFeatureContext, NO_STORE } from '@/lib/dashboard/guests/guard'
import { tierAtLeast } from '@/lib/dashboard/tier'
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit'
import { amsterdamCivilDate } from '@/lib/dashboard/date/amsterdamDay'
import { loadInsightData } from '@/lib/dashboard/insights/queries'
import { daysBetween } from '@/lib/dashboard/insights/compute'
import { buildMonthlyReport, isReportableMonth, monthBounds } from '@/lib/dashboard/reports/monthlyReport'
import { buildMonthlyReportSheet } from '@/lib/dashboard/reports/monthlyReportSheet'
import { buildXlsx, XLSX_CONTENT_TYPE } from '@/lib/export/xlsx'
import { renderMonthlyReportPdf } from '@/lib/dashboard/reports/monthlyReportPdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function slugify(name: string): string {
  return (
    name
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'restaurant'
  )
}

export async function GET(req: NextRequest) {
  const resolved = await resolveFeatureContext('insights.read', 'plus')
  if (!resolved.ok) return resolved.response
  const { restaurantId, staff, tier } = resolved.ctx

  const sp = req.nextUrl.searchParams
  const locale: 'nl' | 'en' = sp.get('locale') === 'en' ? 'en' : 'nl'
  const rawFormat = sp.get('format')
  const format = rawFormat === 'xlsx' || rawFormat === 'csv' ? 'xlsx' : 'pdf'
  const today = amsterdamCivilDate(new Date())
  const month = sp.get('month') ?? today.slice(0, 7)
  if (!isReportableMonth(month, today)) {
    return NextResponse.json({ ok: false, code: 'invalid_month' }, { status: 400, headers: NO_STORE })
  }

  const bounds = monthBounds(month)
  const to = bounds.to > today ? today : bounds.to
  const data = await loadInsightData(restaurantId, {
    from: bounds.from,
    to,
    days: daysBetween(bounds.from, to) + 1,
    preset: 'custom',
  })
  const includeRevenue = tierAtLeast(tier, 'premium')
  const report = buildMonthlyReport({
    month,
    civilToday: today,
    bookings: data.bookings,
    orders: data.orders,
    locale,
    includeRevenue,
  })

  const admin = await createSupabaseServerClientAdmin()
  const { data: restaurant } = await admin
    .from('restaurants')
    .select('name, display_name')
    .eq('id', restaurantId)
    .maybeSingle<{ name: string | null; display_name: string | null }>()
  const restaurantName = restaurant?.display_name || restaurant?.name || 'Restaurant'

  await dashboardAudit({
    restaurantId,
    staffId: staff.id,
    eventType: 'insights.report_downloaded',
    eventData: { month, format },
  })

  const base = `${locale === 'en' ? 'monthly-report' : 'maandrapport'}-${slugify(restaurantName)}-${month}`

  if (format === 'xlsx') {
    return new NextResponse(Buffer.from(buildXlsx(buildMonthlyReportSheet(report, locale, includeRevenue))), {
      status: 200,
      headers: {
        'Content-Type': XLSX_CONTENT_TYPE,
        'Content-Disposition': `attachment; filename="${base}.xlsx"`,
        'Cache-Control': 'private, no-store',
      },
    })
  }

  const pdf = await renderMonthlyReportPdf({
    report,
    restaurantName,
    locale,
    revenueIncluded: includeRevenue,
    generatedAt: new Date(),
  })
  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${base}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
