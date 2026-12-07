import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { canDeleteAccount } from '@/lib/account/deletion'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import DeleteAccountForm from './DeleteAccountForm'
import Icon from '@/components/dashboard/kit/Icon'

export const dynamic = 'force-dynamic'

type Params = { locale: string }

const font = { fontFamily: 'var(--font-jost), Jost, sans-serif' } as const

// LAUNCH-4 U2 — /dashboard/settings/account/delete. Owner-only; every other role sees a short refusal
// (the API refuses them too). This is the URL the mobile app opens for Apple 5.1.1(v).
export default async function DeleteAccountPage({ params }: { params: Promise<Params> }) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)
  const t = await getTranslations({ locale, namespace: 'dashboard.settings.accountDelete' })
  const restaurantName = (context.restaurant.display_name || context.restaurant.legal_name || context.restaurant.name || '') as string

  return (
    <div className="max-w-[640px] pb-12">
      <Link
        href="/dashboard/settings/account"
        className="tafel-tap group inline-flex items-center gap-3 text-[15px] font-medium text-ink"
      >
        <span aria-hidden="true" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-paper transition-colors group-hover:bg-ink group-hover:text-sheet">
          <Icon name="chevL" size={18} />
        </span>
        {t('back')}
      </Link>

      <SectionHeader title={t('title')} />

      {!canDeleteAccount(context.staff.role) ? (
        <p
          role="alert"
          data-testid="account-delete-owner-only"
          className="mt-6 rounded-row bg-danger-bg p-4 text-[14px] text-danger"
          style={{ ...font, fontWeight: 400 }}
        >
          {t('ownerOnly')}
        </p>
      ) : (
        <DeleteAccountForm
          locale={locale}
          restaurantName={restaurantName}
          labels={{
            warning: t('warning'),
            confirmLabel: t('confirmLabel', { name: restaurantName }),
            passwordLabel: t('passwordLabel'),
            submit: t('submit'),
            submitting: t('submitting'),
            blockedTitle: t('blockedTitle'),
            blocked: {
              upcoming_paid_deposit: t('blocked.upcoming_paid_deposit'),
              open_tab: t('blocked.open_tab'),
              paid_order_open: t('blocked.paid_order_open'),
            },
            errors: {
              name_mismatch: t('errors.name_mismatch'),
              wrong_password: t('errors.wrong_password'),
              rate_limited: t('errors.rate_limited'),
              forbidden: t('errors.forbidden'),
              incomplete: t('errors.incomplete'),
              generic: t('errors.generic'),
            },
          }}
        />
      )}
    </div>
  )
}
