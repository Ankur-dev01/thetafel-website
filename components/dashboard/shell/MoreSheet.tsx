'use client';

import { useBodyScrollLock } from '@/lib/dashboard/useBodyScrollLock';
import { Link, usePathname } from '@/i18n/routing';
import type { DashboardNavItem } from '@/lib/dashboard/nav';
import { activeNavKey } from '@/lib/dashboard/nav';
import { NavIcon } from './navIcons';
import SupportLink from './SupportLink';

/**
 * Phone "Meer" bottom sheet — slides up over the tab bar with the secondary
 * sections (Tabs, Gasten, Menu, Inzichten, Instellingen). Dismisses on
 * backdrop tap or any item tap. Redesign: cream sheet, pill rows.
 */

type MoreSheetProps = {
  open: boolean;
  onClose: () => void;
  locale: 'nl' | 'en';
  items: DashboardNavItem[];
};

export default function MoreSheet({ open, onClose, locale, items }: MoreSheetProps) {
  // Prevent body scroll while the sheet is open (counted lock, safe with
  // the detail panel/sheet).
  useBodyScrollLock(open);
  const pathname = usePathname();
  const active = activeNavKey(pathname || '/');

  return (
    <>
      {/* Backdrop */}
      <div
        className={
          'md:hidden fixed inset-0 bg-ink/50 z-40 transition-opacity duration-200 ' +
          (open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none')
        }
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet */}
      <div
        data-app-hide
        role="dialog"
        aria-modal="true"
        aria-label={locale === 'nl' ? 'Meer secties' : 'More sections'}
        aria-hidden={!open}
        className={
          'md:hidden fixed inset-x-0 bottom-0 z-50 rounded-t-[32px] bg-sheet transition-transform duration-200 ' +
          (open ? 'translate-y-0' : 'translate-y-full')
        }
      >
        <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-ink/15" aria-hidden="true" />
        <nav className="p-4 pb-[calc(32px+env(safe-area-inset-bottom))]">
          <ul className="flex flex-col gap-1">
            {items.map((item) => {
              const label = locale === 'nl' ? item.label_nl : item.label_en;
              const isActive = active === item.key;
              return (
                <li key={item.key}>
                  <Link
                    href={item.path}
                    onClick={onClose}
                    tabIndex={open ? 0 : -1}
                    aria-current={isActive ? 'page' : undefined}
                    className={
                      'tafel-tap flex h-14 items-center gap-3 rounded-full p-1.5 pr-4 text-ink transition-colors ' +
                      (isActive ? 'bg-tf-orange' : 'hover:bg-paper')
                    }
                  >
                    <span
                      className={
                        'inline-flex h-11 w-11 flex-none items-center justify-center rounded-full ' +
                        (isActive ? 'bg-ink text-tf-orange' : 'bg-paper')
                      }
                    >
                      <NavIcon icon={item.icon} />
                    </span>
                    <span className={'text-[16px] ' + (isActive ? 'font-semibold' : 'font-medium')}>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <SupportLink locale={locale} variant="sheet" />
        </nav>
      </div>
    </>
  );
}
