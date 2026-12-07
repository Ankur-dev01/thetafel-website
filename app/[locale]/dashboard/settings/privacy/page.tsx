import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import Icon from '@/components/dashboard/kit/Icon'

export const dynamic = 'force-dynamic'

type Params = { locale: string }
type SearchParams = { page?: string }

const PAGE_SIZE = 50

type Row = {
  id: string
  event_type: string
  event_data: { requestReference?: string; reason?: string } | null
  created_at: string
}


const KNOWN_REASONS = ['upcoming_booking', 'active_order', 'payment_in_flight'] as const

export default async function PrivacySettingsPage({
  params,
  searchParams,
}: {
  params: Promise<Params>
  searchParams: Promise<SearchParams>
}) {
  const { locale: rawLocale } = await params
  const { page: rawPage } = await searchParams
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)

  // Owner + manager. (Managers don't exist yet — the check is here so it's
  // already correct when they do.)
  if (context.staff.role !== 'owner' && context.staff.role !== 'manager') {
    redirect(locale === 'en' ? '/en/dashboard/settings' : '/dashboard/settings')
  }

  const page = Math.max(1, Number.parseInt(rawPage ?? '1', 10) || 1)
  const from = (page - 1) * PAGE_SIZE
  const since = new Date()
  since.setFullYear(since.getFullYear() - 1)

  // Only the per-restaurant fan-out rows (written by the guest privacy routes).
  // Selects no guest id, IP or user agent — nothing identifying leaves the DB.
  const supabase = await createSupabaseServerClient()
  const { data, count, error } = await supabase
    .from('consumer_audit_logs')
    .select('id, event_type, event_data, created_at', { count: 'exact' })
    .eq('restaurant_id', context.restaurant.id)
    .in('event_type', [
      'privacy.data_export_completed',
      'privacy.data_deletion_completed',
      'privacy.data_deletion_blocked',
    ])
    .eq('event_data->>fanout', 'true')
    .gte('created_at', since.toISOString())
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1)
    .returns<Row[]>()

  if (error) throw new Error('failed to load privacy requests')

  const rows = data ?? []
  const total = count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const t = await getTranslations({ locale, namespace: 'dashboard.settings.privacy' })
  const fmt = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    timeZone: 'Europe/Amsterdam',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  const typeLabel = (eventType: string) =>
    eventType === 'privacy.data_export_completed' ? t('type.export') : t('type.deletion')

  const statusLabel = (r: Row) => {
    if (r.event_type !== 'privacy.data_deletion_blocked') return t('status.completed')
    const reason = r.event_data?.reason
    const known = (KNOWN_REASONS as readonly string[]).includes(reason ?? '')
    return `${t('status.blocked')} — ${known ? t(`reason.${reason}`) : t('reason.other')}`
  }

  const pageHref = (p: number) => `/dashboard/settings/privacy?page=${p}`

  return (
    <div className="max-w-[640px]">
      <Link
        href="/dashboard/settings"
        className="tafel-tap group inline-flex items-center gap-3 text-[15px] font-medium text-ink"
      >
        <span aria-hidden="true" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-paper transition-colors group-hover:bg-ink group-hover:text-sheet">
          <Icon name="chevL" size={18} />
        </span>
        {t('back')}
      </Link>

      <SectionHeader title={t('title')} subtitle={t('subtitle')} />

      {/* Copy pending legal review. */}
      <section className="mt-6 bg-paper rounded-block p-5 md:p-6" data-testid="privacy-explainer">
        <p className="text-[14px] text-ink leading-relaxed font-normal">
          {t('explainer')}
        </p>
      </section>

      <section className="mt-4 bg-paper rounded-block p-5 md:p-6" data-testid="privacy-requests">
        <h2 className="tf-display text-[28px] text-ink md:text-[32px]">
          {t('requestsTitle')}
        </h2>

        {rows.length === 0 ? (
          <p className="mt-3 text-[13px] text-muted font-light" data-testid="privacy-empty">
            {t('empty')}
          </p>
        ) : (
          <table className="mt-4 w-full text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-muted">
                <th className="py-2 font-medium">{t('columns.date')}</th>
                <th className="py-2 font-medium">{t('columns.type')}</th>
                <th className="py-2 font-medium">{t('columns.status')}</th>
                <th className="py-2 font-medium">{t('columns.reference')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-hairline align-top" data-testid="privacy-row">
                  <td className="py-2 pr-2 text-muted whitespace-nowrap">{fmt.format(new Date(r.created_at))}</td>
                  <td className="py-2 pr-2 text-ink">{typeLabel(r.event_type)}</td>
                  <td className="py-2 pr-2 text-ink">{statusLabel(r)}</td>
                  <td className="py-2 text-muted">{r.event_data?.requestReference ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {totalPages > 1 && (
          <nav className="mt-4 flex items-center justify-between text-[13px]" aria-label={t('pagination')}>
            {page > 1 ? (
              <Link href={pageHref(page - 1)} className="text-tf-orange-text underline underline-offset-2">
                &larr; {t('prev')}
              </Link>
            ) : (
              <span />
            )}
            <span className="text-muted font-light">
              {page} / {totalPages}
            </span>
            {page < totalPages ? (
              <Link href={pageHref(page + 1)} className="text-tf-orange-text underline underline-offset-2">
                {t('next')} &rarr;
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </section>
    </div>
  )
}
