import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import AccountSettings from './AccountSettings'
import { canDeleteAccount } from '@/lib/account/deletion'
import Icon from '@/components/dashboard/kit/Icon'

export const dynamic = 'force-dynamic'

type Params = { locale: string }

// Open to every staff role — each member edits only their own account.
export default async function AccountSettingsPage({ params }: { params: Promise<Params> }) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)
  const t = await getTranslations({ locale, namespace: 'dashboard.settings.account' })

  const labelKeys = [
    'nameTitle', 'nameLabel', 'nameInvalid',
    'emailTitle', 'currentEmail', 'newEmailLabel', 'emailInvalid', 'emailSame', 'emailSent',
    'emailFailed', 'emailBusinessNote', 'emailBusinessLink',
    'passwordTitle', 'currentPasswordLabel', 'newPasswordLabel', 'confirmPasswordLabel',
    'passwordTooShort', 'passwordMismatch', 'passwordWrong', 'passwordSame', 'passwordWeak',
    'passwordChanged',
    'languageTitle', 'languageNl', 'languageEn',
    'signOutTitle', 'signOutDescription', 'signOutButton', 'signOutConfirmTitle',
    'signOutConfirmBody', 'signOutConfirm',
    'cancel', 'save', 'saving', 'saved', 'genericError', 'rateLimited',
  ] as const
  const labels = Object.fromEntries(labelKeys.map((k) => [k, t(k)])) as Record<
    (typeof labelKeys)[number],
    string
  >

  return (
    <div className="max-w-[640px] pb-12">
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

      <AccountSettings
        locale={locale}
        initialName={context.staff.display_name}
        email={context.userEmail ?? ''}
        language={context.staff.language}
        businessHref={locale === 'en' ? '/en/dashboard/settings/business' : '/dashboard/settings/business'}
        labels={labels}
      />

      {/* LAUNCH-4 U2: owner-only Danger zone. The delete page URL is also what the mobile app opens. */}
      {canDeleteAccount(context.staff.role) && (
        <section className="mt-10 rounded-row border border-danger/30 bg-paper p-5" data-testid="account-danger-zone">
          <h2 className="text-[16px] text-danger font-semibold">
            {t('dangerZoneTitle')}
          </h2>
          <p className="mt-2 text-[14px] text-muted font-normal">
            {t('dangerZoneBody')}
          </p>
          <Link
            href="/dashboard/settings/account/delete"
            className="tafel-tap mt-4 inline-block rounded-full border border-danger px-4 py-2.5 text-[14px] text-danger font-semibold"
            data-testid="account-delete-link"
          >
            {t('dangerZoneLink')}
          </Link>
        </section>
      )}
    </div>
  )
}
