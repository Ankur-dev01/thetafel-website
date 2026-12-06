import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { canViewPath } from '@/lib/dashboard/permissions'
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

  return (
    <div className="max-w-[760px]">
      <SectionHeader title={t('title')} />

      <div className="mt-2">
        <h2 className="tf-display mb-3 text-[28px] text-ink md:text-[32px]">
          {t('status.title')}
        </h2>
        <PauseControl
          initialPausedAt={context.restaurant.paused_at}
          initialPauseReason={
            context.restaurant.pause_reason as 'manual' | 'billing_suspended' | 'subscription_cancelled' | null
          }
        />
      </div>

      {canViewPath(context.staff.role, '/dashboard/settings/business') && (
      <div className="mt-8">
        <Link
          href="/dashboard/settings/business"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="door" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.business')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.businessDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/hours') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/hours"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="hours" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.hours')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.hoursDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/floor') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/floor"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="floor" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.floor')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.floorDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/booking') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/booking"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="bookings" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.booking')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.bookingDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/ordering') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/ordering"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="orders" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.ordering')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.orderingDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/qr') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/qr"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="qr" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.qr')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.qrDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/branding') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/branding"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="brush" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.branding')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.brandingDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/notifications') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/notifications"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="bell" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.notifications')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.notificationsDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/payments') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/payments"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="card" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.payments')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.paymentsDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/account') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/account"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="user" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.account')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.accountDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/privacy') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/privacy"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="shield" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.privacy')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.privacyDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/billing') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/billing"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="invoice" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.billing')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.billingDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}

      {canViewPath(context.staff.role, '/dashboard/settings/staff') && (
      <div className="mt-2">
        <Link
          href="/dashboard/settings/staff"
          className="tafel-tap group flex items-center gap-4 rounded-row bg-paper p-3 pr-4 transition-colors hover:bg-paper/70"
        >
          <span aria-hidden="true" className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-sheet text-ink transition-colors group-hover:bg-tf-orange">
            <Icon name="team" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">
              {t('hub.links.staff')}
            </span>
            <span className="mt-0.5 block text-[14px] text-muted">
              {t('hub.links.staffDesc')}
            </span>
          </span>
          <span aria-hidden="true" className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      )}
    </div>
  )
}
