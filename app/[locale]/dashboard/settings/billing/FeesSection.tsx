import { getTranslations } from 'next-intl/server'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { formatFeeEuros as formatEuros } from '@/lib/fees/format'
import { loadMonthFees } from '@/lib/fees/query'
import { addMonths, amsterdamMonthOf, MONTH_RE, monthRange, rowDate } from '@/lib/fees/summary'

const labelStyle = { fontFamily: 'var(--font-jost), Jost, sans-serif', fontWeight: 600 } as const
const mutedStyle = { fontFamily: 'var(--font-jost), Jost, sans-serif', fontWeight: 300 } as const

const MONTHS_BACK = 12

/** "Transactiekosten / Transaction fees": owner-only, rendered by the billing page. */
export default async function FeesSection({
  restaurantId,
  locale,
  requestedMonth,
}: {
  restaurantId: string
  locale: 'nl' | 'en'
  requestedMonth: string | undefined
}) {
  const t = await getTranslations({ locale, namespace: 'dashboard.settings.billing.fees' })
  const current = amsterdamMonthOf(new Date())
  const months = Array.from({ length: MONTHS_BACK }, (_, i) => addMonths(current, -i))
  const month = requestedMonth && MONTH_RE.test(requestedMonth) && months.includes(requestedMonth) ? requestedMonth : current

  const admin = await createSupabaseServerClientAdmin()
  const { rows, totals } = await loadMonthFees(admin, restaurantId, month)
  const range = monthRange(month)

  const monthFmt = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', { timeZone: 'UTC', month: 'long', year: 'numeric' })
  const monthLabel = (m: string) => monthFmt.format(new Date(`${m}-01T12:00:00Z`))
  const dateFmt = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    timeZone: 'Europe/Amsterdam',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const statusLabel = (s: string) => {
    try {
      return t(`statuses.${s}`)
    } catch {
      return s
    }
  }

  return (
    <section className="mt-4 bg-white rounded-card p-5" data-testid="billing-fees-card">
      <h2 className="text-[15px] text-[#1e1508]" style={labelStyle}>
        {t('title')}
      </h2>
      <p className="mt-1 text-[12px] text-[#6f6353]" style={mutedStyle}>
        {t('subtitle')}
      </p>

      <form method="get" className="mt-4 flex flex-wrap items-center gap-2" data-testid="fees-month-form">
        <label htmlFor="fees-month" className="text-[12px] text-[#6f6353]" style={labelStyle}>
          {t('month')}
        </label>
        <select
          id="fees-month"
          name="fees"
          defaultValue={month}
          className="rounded-md border border-[#e5dcc8] bg-white px-2 py-1 text-[13px]"
          data-testid="fees-month-select"
        >
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-md border border-[#e5dcc8] px-3 py-1 text-[13px]" data-testid="fees-month-submit">
          {t('show')}
        </button>
        <a
          href={`/api/dashboard/billing/fees/export?month=${month}&locale=${locale}`}
          className="ml-auto text-[13px] text-amber underline underline-offset-2"
          data-testid="fees-export-link"
        >
          {t('export')}
        </a>
      </form>

      {rows.length === 0 ? (
        <p className="mt-4 text-[13px] text-[#6f6353]" style={mutedStyle} data-testid="fees-empty">
          {t('empty')}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-[13px]" data-testid="fees-table">
            <thead>
              <tr className="text-left text-[12px] text-[#8c8577] uppercase tracking-[0.06em]">
                <th className="py-2 font-medium">{t('date')}</th>
                <th className="py-2 font-medium">{t('order')}</th>
                <th className="py-2 font-medium text-right">{t('base')}</th>
                <th className="py-2 font-medium text-right">{t('fee')}</th>
                <th className="py-2 pl-3 font-medium">{t('status')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-[#f0e8d6]" data-testid="fees-row" data-status={r.status}>
                  <td className="py-2 pr-2 whitespace-nowrap text-[#6f6353]">{dateFmt.format(new Date(rowDate(r, range)))}</td>
                  <td className="py-2 pr-2 text-[#1e1508]" data-testid="fees-row-ref">{r.order_ref ?? '—'}</td>
                  <td className="py-2 text-right whitespace-nowrap">{formatEuros(r.base_cents, locale)}</td>
                  <td className="py-2 text-right whitespace-nowrap" data-testid="fees-row-fee">{formatEuros(r.total_fee_cents, locale)}</td>
                  <td className="py-2 pl-3">{statusLabel(r.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rows.length > 0 && (
        <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-[13px]" data-testid="fees-totals">
          <dt className="text-[#6f6353]">{t('totals.collected')}</dt>
          <dd className="text-right" data-testid="fees-total-collected">{formatEuros(totals.collectedCents, locale)}</dd>
          <dt className="text-[#6f6353]">{t('totals.reversed')}</dt>
          <dd className="text-right" data-testid="fees-total-reversed">{formatEuros(totals.reversedCents, locale)}</dd>
          <dt className="text-[#1e1508]" style={labelStyle}>{t('totals.net')}</dt>
          <dd className="text-right text-[#1e1508]" style={labelStyle} data-testid="fees-total-net">{formatEuros(totals.netCents, locale)}</dd>
        </dl>
      )}
    </section>
  )
}
