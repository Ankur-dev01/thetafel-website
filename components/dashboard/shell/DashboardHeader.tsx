'use client';

import { Link, usePathname } from '@/i18n/routing';
import LanguageToggle from './LanguageToggle';
import ChimeToggle from './ChimeToggle';
import { useChimeEnabledState } from '@/components/dashboard/orders/useOrderChime';
import Icon from '@/components/dashboard/kit/Icon';
import { iconButtonClasses } from '@/components/dashboard/kit/IconButton';
import TafelWordmark from './TafelWordmark';

/**
 * Sticky header row on the cream main pane: restaurant name (small) left,
 * live-status chip + language toggle right. Page titles are rendered by the
 * pages themselves, not here.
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

  return (
    <header className="bg-ink text-sheet">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pb-4 pt-3 md:flex-nowrap md:px-4 md:pr-6 md:py-4">
        {/* Phone (and the sidebar-less kitchen shell): the logo lives here */}
        <span className={showLogout ? 'flex-none' : 'flex-none md:hidden'}>
          <TafelWordmark compact />
        </span>
        {/* Restaurant name: own full-width line on phones, left of the controls from md up */}
        <div
          className="tf-display order-last w-full truncate text-[34px] md:order-none md:w-auto md:min-w-0 md:flex-1 md:text-[28px]"
          title={restaurantName}
        >
          {restaurantName}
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
