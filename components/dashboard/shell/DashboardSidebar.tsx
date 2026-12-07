'use client';

import { Link, usePathname } from '@/i18n/routing';
import { useTranslations } from 'next-intl';
import type { DashboardNavItem, StaffRole } from '@/lib/dashboard/nav';
import Icon from '@/components/dashboard/kit/Icon';
import { activeNavKey } from '@/lib/dashboard/nav';
import { NavIcon } from './navIcons';
import SupportLink from './SupportLink';
import TafelWordmark from './TafelWordmark';

/**
 * Desktop sidebar (≥ 768px) on the dark Tafel shell (redesign).
 * 768–1100px: 72px rail of round icon buttons (labels as native tooltips).
 * ≥ 1100px: 248px sidebar, each item a pill; the active one is a full
 * Tafel-orange pill with its icon in an ink circle.
 */

type DashboardSidebarProps = {
  locale: 'nl' | 'en';
  restaurantName: string;
  staffRole: StaffRole;
  items: DashboardNavItem[];
};

/** Two-letter monogram for the account disc: "Brasserie Noord" → "BN", "OTS" → "OT". */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '·';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export default function DashboardSidebar({
  locale,
  restaurantName,
  staffRole,
  items,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const active = activeNavKey(pathname || '/');
  const tRoles = useTranslations('dashboard.settings.staff.roles');
  const logoutLabel = locale === 'en' ? 'Log out' : 'Uitloggen';

  return (
    <div className="flex h-full flex-col gap-7 px-3 py-5 min-[1100px]:px-4">
      {/* Logo */}
      <div className="flex h-11 items-center justify-center min-[1100px]:justify-start min-[1100px]:px-3">
        <TafelWordmark compact className="min-[1100px]:hidden" />
        <TafelWordmark className="hidden min-[1100px]:inline-flex" />
      </div>

      {/* Nav */}
      <nav aria-label={locale === 'nl' ? 'Dashboardnavigatie' : 'Dashboard navigation'} className="flex-1 overflow-y-auto">
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const isActive = active === item.key;
            const label = locale === 'nl' ? item.label_nl : item.label_en;
            return (
              <li key={item.key}>
                <Link
                  href={item.path}
                  title={label}
                  aria-current={isActive ? 'page' : undefined}
                  className={
                    'tafel-tap flex h-12 items-center gap-3 rounded-full p-1.5 transition-colors ' +
                    'justify-center min-[1100px]:justify-start ' +
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tf-orange ' +
                    (isActive
                      ? 'bg-tf-orange text-ink'
                      : 'text-muted-on-dark hover:bg-ink-2 hover:text-sheet')
                  }
                >
                  <span
                    className={
                      'inline-flex h-9 w-9 flex-none items-center justify-center rounded-full ' +
                      (isActive ? 'bg-ink text-tf-orange' : '')
                    }
                  >
                    <NavIcon icon={item.icon} size={19} />
                  </span>
                  <span
                    className={
                      'hidden truncate pr-3 text-[15px] leading-snug min-[1100px]:inline ' +
                      (isActive ? 'font-semibold' : 'font-medium')
                    }
                  >
                    {label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Support line + account card (initials, restaurant, role, log out) */}
      <div className="flex flex-col gap-3">
        <div className="min-[1100px]:px-3">
          <SupportLink locale={locale} variant="sidebar" />
        </div>
        <div
          className="flex flex-col items-center gap-2 min-[1100px]:flex-row min-[1100px]:gap-3 min-[1100px]:rounded-full min-[1100px]:bg-ink-2 min-[1100px]:p-1.5 min-[1100px]:pr-2"
          data-testid="sidebar-account"
        >
          <span
            aria-hidden="true"
            title={restaurantName}
            className="tf-display inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-peach text-[18px] text-ink"
          >
            {initialsOf(restaurantName)}
          </span>
          <span className="hidden min-w-0 flex-1 min-[1100px]:block">
            <span className="block truncate text-[14px] font-semibold leading-tight text-sheet" title={restaurantName}>
              {restaurantName}
            </span>
            <span className="block truncate text-[12px] leading-tight text-muted-on-dark">
              {tRoles(staffRole)}
            </span>
          </span>
          <button
            type="button"
            title={logoutLabel}
            aria-label={logoutLabel}
            data-testid="sidebar-logout"
            onClick={async () => {
              try {
                await fetch('/api/auth/logout', { method: 'POST' });
              } finally {
                window.location.assign(locale === 'en' ? '/en/login' : '/login');
              }
            }}
            className="tafel-tap inline-flex h-9 w-9 flex-none items-center justify-center rounded-full text-muted-on-dark hover:bg-ink hover:text-sheet"
          >
            <Icon name="logout" size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
