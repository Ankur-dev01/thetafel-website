'use client';

import { Link, usePathname } from '@/i18n/routing';
import type { DashboardNavItem } from '@/lib/dashboard/nav';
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
  items: DashboardNavItem[];
};

export default function DashboardSidebar({
  locale,
  restaurantName,
  items,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const active = activeNavKey(pathname || '/');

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

      {/* Restaurant + support — quiet card at the bottom */}
      <div className="flex flex-col gap-2 min-[1100px]:rounded-[24px] min-[1100px]:bg-ink-2 min-[1100px]:p-4">
        <div className="hidden min-[1100px]:block">
          <div className="truncate text-[14px] font-semibold text-sheet" title={restaurantName}>
            {restaurantName}
          </div>
        </div>
        <SupportLink locale={locale} variant="sidebar" />
      </div>
    </div>
  );
}
