import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { canViewPath } from '@/lib/dashboard/permissions'
import { SETTINGS_LINKS } from '@/lib/dashboard/settingsLinks'
import Icon from '@/components/dashboard/kit/Icon'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import PauseControl from '@/components/dashboard/settings/PauseControl'

export const dynamic = 'force-dynamic'

type Params = { locale: string }

export default async function SettingsPage({ params }: { params: Promise<Params> }) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)
  const t = await getTranslations('dashboard.settings')

  const links = SETTINGS_LINKS.filter((l) => canViewPath(context.staff.role, l.path))

  return (
    <div>
      <SectionHeader title={t('title')} />

      <section className="mt-2" aria-labelledby="settings-status-title">
        <h2 id="settings-status-title" className="sr-only">
          {t('status.title')}
        </h2>
        <PauseControl
          initialPausedAt={context.restaurant.paused_at}
          initialPauseReason={
            context.restaurant.pause_reason as 'manual' | 'billing_suspended' | 'subscription_cancelled' | null
          }
        />
      </section>

      <ul className="tf-stagger mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {links.map((link) => (
          <li key={link.key}>
            <Link
              href={link.path}
              className="tf-lift group flex h-full items-center gap-4 rounded-row bg-paper p-3 pr-4 sm:min-h-[196px] sm:flex-col sm:items-stretch sm:gap-0 sm:rounded-block sm:p-5"
            >
              <span className="flex items-start justify-between sm:mb-auto">
                <span
                  aria-hidden="true"
                  className="tf-disc inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink sm:rounded-[16px]"
                >
                  <Icon name={link.icon} size={22} />
                </span>
                <span
                  aria-hidden="true"
                  className="tf-arrow hidden h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet sm:inline-flex"
                >
                  <Icon name="arrow" size={18} />
                </span>
              </span>
              <span className="min-w-0 flex-1 sm:mt-6 sm:flex-none">
                <span className="block text-[16px] font-semibold text-ink sm:tf-display sm:text-[28px] sm:font-extrabold">
                  {t(`hub.links.${link.key}`)}
                </span>
                <span className="mt-0.5 block text-[14px] leading-snug text-muted sm:mt-2">
                  {t(`hub.links.${link.key}Desc`)}
                </span>
              </span>
              <span
                aria-hidden="true"
                className="tf-arrow inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet sm:hidden"
              >
                <Icon name="arrow" size={16} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
