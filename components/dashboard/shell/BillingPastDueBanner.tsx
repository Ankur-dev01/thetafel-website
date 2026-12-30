import { Link } from '@/i18n/routing'
import Icon from '@/components/dashboard/kit/Icon'
import { buttonClasses } from '@/components/dashboard/kit/Button'

/**
 * Ochre card shown on every dashboard page while the subscription is
 * `past_due` (a recurring charge failed and the grace clock is running).
 * Server component — the layout resolves the date.
 */

type Props = {
  locale: 'nl' | 'en'
  /** Date (Amsterdam) the restaurant goes offline: grace start + 14 days. */
  offlineDate: string
}

export default function BillingPastDueBanner({ locale, offlineDate }: Props) {
  const text =
    locale === 'en'
      ? `Your payment failed. Your restaurant goes offline for guests on ${offlineDate}.`
      : `Je betaling is mislukt. Je restaurant gaat op ${offlineDate} offline voor gasten.`
  const action = locale === 'en' ? 'Go to billing' : 'Naar facturatie'

  return (
    <div
      role="status"
      data-app-hide
      data-testid="billing-past-due-banner"
      className="mb-4 flex flex-wrap items-center gap-4 rounded-block bg-ochre p-3 pl-4"
    >
      <span className="inline-flex h-12 w-12 flex-none items-center justify-center rounded-[16px] bg-ink text-ochre">
        <Icon name="card" size={22} />
      </span>
      <p className="min-w-[200px] flex-1 text-[15px] font-medium text-ink">{text}</p>
      <Link href="/dashboard/settings/billing" className={buttonClasses({ variant: 'primary', size: 'md' })}>
        {action}
      </Link>
    </div>
  )
}
