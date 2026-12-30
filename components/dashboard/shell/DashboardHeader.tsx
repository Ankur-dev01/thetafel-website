'use client';

import { Link, usePathname } from '@/i18n/routing';
import { useTranslations } from 'next-intl';
import { pageTitleFor, pageTrail } from '@/lib/dashboard/pageTitles';
import LanguageToggle from './LanguageToggle';
import ChimeToggle from './ChimeToggle';
import { useChimeEnabledState } from '@/components/dashboard/orders/useOrderChime';
import Icon from '@/components/dashboard/kit/Icon';
import { iconButtonClasses } from '@/components/dashboard/kit/IconButton';
import TafelWordmark from './TafelWordmark';

/**
 * Header on the ink frame (approved design, Dec 2026): a mono breadcrumb
 * ("dashboard / settings / opening hours") above the condensed caps page
 * title on the left; live status, language and account on the right. The
 * title comes from lib/dashboard/pageTitles.ts, so it renders on the server
 * with the page (no flash) and pages don't repeat it on the cream sheet.
 * Phone: logo + controls on one row, then "date · restaurant" and the title.
 */

type DashboardHeaderProps = {
  locale: 'nl' | 'en';
  restaurantName: string;
  paused: boolean;
  /** Kitchen gets the single-purpose shell: language + account + log out only. */
  showLogout?: boolean;
};

export default function DashboardHeader({
  locale,
  restaurantName,
  paused,
  showLogout = false,
}: DashboardHeaderProps) {
  const statusLabel = paused
    ? locale === 'nl'
      ? 'Gepauzeerd'
      : 'Paused'
    : 'Live';

  const pathname = usePathname();
  const showChimeToggle = pathname === '/dashboard/orders';
  const [chimeEnabled, setChimeEnabled] = useChimeEnabledState();

  const t = useTranslations();
  const entry = pageTitleFor(pathname);
  const trail = entry ? pageTrail(entry) : [];
  const titleOf = (ns: string) => t(`${ns}.title` as never) as string;
  const pageTitle = entry ? titleOf(entry.ns) : restaurantName;
  const dateLabel = new Intl.DateTimeFormat(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Europe/Amsterdam',
  })
    .format(new Date())
    .replace(/\./g, '')
    .toLowerCase();
  const isToday = entry?.path === '/dashboard';

  return (
    <header className="bg-ink text-sheet">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 px-4 pb-5 pt-3 md:flex-nowrap md:items-end md:px-4 md:pb-5 md:pr-6 md:pt-5">
        {/* Phone (and the sidebar-less kitchen shell): the logo lives here */}
        <span className={showLogout ? 'flex-none' : 'flex-none md:hidden'}>
          <TafelWordmark compact />
        </span>
        {/* Breadcrumb + page title: own full-width line on phones, left of the controls from md up */}
        <div className="order-last w-full min-w-0 md:order-none md:w-auto md:flex-1">
          {/* Desktop: dashboard / section / page */}
          <nav
            data-app-hide
            aria-label={locale === 'en' ? 'Breadcrumb' : 'Kruimelpad'}
            className={`tf-num mb-2.5 truncate text-[13px] text-muted-on-dark ${showLogout ? 'hidden' : 'hidden md:block'}`}
            data-testid="header-breadcrumb"
          >
            <Link href="/dashboard" className="hover:text-sheet">
              dashboard
            </Link>
            {trail.map((step, i) => {
              const last = i === trail.length - 1;
              if (step.path === '/dashboard') return null;
              return (
                <span key={step.path}>
                  <span aria-hidden="true"> / </span>
                  {last ? (
                    <span aria-current="page">{titleOf(step.ns).toLowerCase()}</span>
                  ) : (
                    <Link href={step.path} className="hover:text-sheet">
                      {titleOf(step.ns).toLowerCase()}
                    </Link>
                  )}
                </span>
              );
            })}
            {isToday && (
              <span suppressHydrationWarning>
                {' / '}
                {titleOf('dashboard.today').toLowerCase()} · {dateLabel}
              </span>
            )}
          </nav>
          {/* Phone + kitchen: date · restaurant */}
          <p
            className={`tf-num mb-1.5 truncate text-[12px] text-muted-on-dark ${showLogout ? '' : 'md:hidden'}`}
            title={restaurantName}
            suppressHydrationWarning
          >
            {dateLabel} · {restaurantName}
          </p>
          <h1
            className="tf-display truncate pb-0.5 text-[44px] text-sheet md:text-[52px] lg:text-[64px]"
            data-testid="header-title"
            title={pageTitle}
          >
            {pageTitle}
          </h1>
        </div>
        <div className="flex flex-shrink-0 items-center gap-1.5 sm:gap-2">
          <span
            className="tf-num inline-flex h-10 items-center gap-2 rounded-full bg-ink-2 px-3.5 text-[13px] text-sheet md:h-11"
            data-testid="header-status"
          >
            {paused ? (
              <Icon name="pause" size={14} strokeWidth={2.5} className="text-ochre" />
            ) : (
              <span className="h-[7px] w-[7px] rounded-full bg-[#7bc86c]" aria-hidden="true" />
            )}
            {statusLabel}
          </span>
          {showChimeToggle && <ChimeToggle enabled={chimeEnabled} onToggle={setChimeEnabled} />}
          <LanguageToggle locale={locale} />
          <Link
            href="/dashboard/settings/account"
            data-testid="header-account"
            aria-label={locale === 'en' ? 'Account' : 'Account'}
            title={locale === 'en' ? 'Account' : 'Account'}
            className={iconButtonClasses('sheet', 44, 'max-md:h-10 max-md:w-10')}
          >
            <Icon name="user" size={20} />
          </Link>
          {showLogout && (
            <button
              type="button"
              data-testid="header-logout"
              onClick={async () => {
                try {
                  await fetch('/api/auth/logout', { method: 'POST' });
                } finally {
                  window.location.assign(locale === 'en' ? '/en/login' : '/login');
                }
              }}
              className="tafel-tap inline-flex h-10 items-center gap-2 rounded-full bg-ink-2 px-3 text-[14px] font-medium text-sheet hover:bg-charcoal sm:px-4 md:h-11"
            >
              <Icon name="logout" size={18} />
              <span className="max-sm:sr-only">{locale === 'en' ? 'Log out' : 'Uitloggen'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
