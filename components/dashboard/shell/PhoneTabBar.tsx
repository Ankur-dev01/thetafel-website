'use client';

import { useState } from 'react';
import { Link, usePathname } from '@/i18n/routing';
import type { DashboardNavItem } from '@/lib/dashboard/nav';
import { activeNavKey } from '@/lib/dashboard/nav';
import { NavIcon } from './navIcons';
import MoreSheet from './MoreSheet';

/**
 * Phone bottom tab bar (< 768px): Vandaag · Reserveringen · Bestellingen · Meer,
 * as a floating ink pill (redesign). The active tab's icon sits in an orange
 * capsule. "Meer" opens a bottom sheet with the remaining sections.
 */

type PhoneTabBarProps = {
  locale: 'nl' | 'en';
  items: DashboardNavItem[];
};

function TabInner({ icon, label, active }: { icon: DashboardNavItem['icon']; label: string; active: boolean }) {
  return (
    <>
      <span
        className={
          'inline-flex h-9 w-12 items-center justify-center rounded-full transition-colors ' +
          (active ? 'bg-tf-orange text-ink' : '')
        }
      >
        <NavIcon icon={icon} />
      </span>
      <span className={'max-w-full truncate px-0.5 text-[11px] leading-none ' + (active ? 'font-semibold' : 'font-medium')}>
        {label}
      </span>
    </>
  );
}

export default function PhoneTabBar({ locale, items }: PhoneTabBarProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const active = activeNavKey(pathname || '/');

  const tabItems = items.filter((i) => i.phoneTab);
  const moreItems = items.filter((i) => !i.phoneTab);
  const moreIsActive = moreItems.some((i) => i.key === active);
  const moreLabel = locale === 'nl' ? 'Meer' : 'More';

  return (
    <>
      <MoreSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        locale={locale}
        items={moreItems}
      />

      <nav
        data-app-hide
        aria-label={locale === 'nl' ? 'Hoofdnavigatie' : 'Main navigation'}
        className="md:hidden fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-30 rounded-[30px] bg-ink px-1.5 py-2 shadow-[0_10px_30px_rgba(16,16,16,0.28)]"
      >
        <ul className="flex">
          {tabItems.map((item) => {
            const isActive = active === item.key && !moreOpen;
            const label = locale === 'nl' ? item.label_nl : item.label_en;
            return (
              <li key={item.key} className="min-w-0 flex-1">
                <Link
                  href={item.path}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setMoreOpen(false)}
                  className={
                    'tafel-tap flex flex-col items-center gap-1 py-0.5 ' +
                    (isActive ? 'text-sheet' : 'text-muted-on-dark')
                  }
                >
                  <TabInner icon={item.icon} label={label} active={isActive} />
                </Link>
              </li>
            );
          })}
          <li className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className={
                'tafel-tap flex w-full flex-col items-center gap-1 py-0.5 ' +
                (moreOpen || moreIsActive ? 'text-sheet' : 'text-muted-on-dark')
              }
            >
              <TabInner icon="more" label={moreLabel} active={moreOpen || moreIsActive} />
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
