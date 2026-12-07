'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import Icon from '@/components/dashboard/kit/Icon';
import type { SettingsLink } from '@/lib/dashboard/settingsLinks';
import { SUPPORT_EMAIL, supportHelpText } from '@/lib/support/contact';

/**
 * SettingsFrame — wraps every settings sub-page.
 *
 * Forms read best at a comfortable line length (about 60–75 characters, so
 * inputs stay around 640px wide); stretching them across a 1400px screen
 * makes them harder to scan. Instead of stretching the form, wide screens
 * (≥ 1280px) get a second column: a sticky settings menu to jump between
 * sub-pages, plus a help card. The settings hub itself and narrower
 * screens render the page unchanged.
 */

type SettingsFrameProps = {
  locale: 'nl' | 'en';
  links: SettingsLink[];
  children: React.ReactNode;
};

export default function SettingsFrame({ locale, links, children }: SettingsFrameProps) {
  const pathname = usePathname() || '';
  const t = useTranslations('dashboard.settings');

  const isHub = pathname === '/dashboard/settings';
  if (isHub) return <>{children}</>;

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,700px)_300px] xl:gap-12 2xl:grid-cols-[minmax(0,780px)_320px] 2xl:gap-16">
      <div className="min-w-0">{children}</div>

      <aside className="hidden xl:block" aria-label={t('title')}>
        <div className="sticky top-6 flex flex-col gap-3 pt-6">
          <nav className="tf-page-in rounded-block bg-paper p-3">
            <div className="tf-display px-3 pb-2 pt-2 text-[22px] text-ink">{t('title')}</div>
            <ul className="flex flex-col gap-0.5">
              {links.map((link) => {
                const active = pathname === link.path || pathname.startsWith(`${link.path}/`);
                return (
                  <li key={link.key}>
                    <Link
                      href={link.path}
                      aria-current={active ? 'page' : undefined}
                      className={
                        'group flex h-11 items-center gap-3 rounded-full pl-1.5 pr-3 text-[14px] ' +
                        (active
                          ? 'bg-ink font-semibold text-sheet'
                          : 'font-medium text-ink/80 hover:bg-sheet hover:text-ink')
                      }
                    >
                      <span
                        aria-hidden="true"
                        className={
                          'inline-flex h-8 w-8 flex-none items-center justify-center rounded-full transition-colors ' +
                          (active ? 'bg-tf-orange text-ink' : 'bg-sheet text-ink group-hover:bg-peach')
                        }
                      >
                        <Icon name={link.icon} size={16} />
                      </span>
                      <span className="truncate">{t(`hub.links.${link.key}`)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="tf-page-in rounded-block bg-ink p-5 text-sheet">
            <span
              aria-hidden="true"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ink-2 text-tf-orange"
            >
              <Icon name="mail" size={18} />
            </span>
            <p className="mt-3 text-[15px] font-semibold">{supportHelpText(locale)}</p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-1 inline-block text-[14px] text-muted-on-dark underline-offset-2 hover:text-sheet hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
}
