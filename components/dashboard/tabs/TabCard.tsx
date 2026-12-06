'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import { formatCents } from '@/lib/dashboard/format/money';
import { formatElapsedHoursMinutes } from '@/lib/dashboard/format/time';
import type { OpenTab } from '@/lib/dashboard/queries/tabs';

const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;

type TabCardProps = {
  tab: OpenTab;
  now: Date;
  locale: 'nl' | 'en';
  onSettle: () => void;
  onWriteOff: () => void;
};

export default function TabCard({ tab, now, locale, onSettle, onWriteOff }: TabCardProps) {
  const t = useTranslations('dashboard.tabs');
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const params = new URLSearchParams(searchParams.toString());
  params.set('tab', tab.id);
  const href = `${pathname}?${params.toString()}`;

  const isStale = now.getTime() - new Date(tab.opened_at).getTime() > FOUR_HOURS_MS;
  const elapsed = formatElapsedHoursMinutes(tab.opened_at, now, locale);

  function handleSettleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    onSettle();
  }

  function handleWriteOffClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    onWriteOff();
  }

  return (
    <Link href={href} className="tafel-tap group block h-full rounded-block" data-testid={`tab-card-${tab.id}`}>
      <div className="flex h-full flex-col gap-3 rounded-block bg-paper p-4 md:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden
              className={`inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full ${isStale ? 'bg-ochre text-ink' : 'bg-sheet text-ink'}`}
            >
              <Icon name="table" size={20} />
            </span>
            <span className="truncate text-[18px] font-semibold text-ink">
              {t('card.table', { label: tab.table_label ?? '—' })}
            </span>
          </div>
          <span
            className={`tf-num inline-flex h-8 flex-shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] ${isStale ? 'bg-ochre text-ink' : 'bg-sheet text-ink'}`}
          >
            <Icon name="clock" size={14} />
            {elapsed}
          </span>
        </div>

        <div className="text-[14px] text-muted">
          {t('card.orders', { count: tab.order_count })} ·{' '}
          {tab.guest_count === 0 ? t('card.guestsUnknown') : t('card.guests', { count: tab.guest_count })}
        </div>

        <div className="tf-display mt-auto text-[44px] text-ink">{formatCents(tab.total_cents)}</div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSettleClick}
            data-testid={`tab-settle-${tab.id}`}
            className={buttonClasses({ variant: 'accent', size: 'sm', className: 'flex-1' })}
          >
            {t('action.settle')}
          </button>
          <button
            type="button"
            onClick={handleWriteOffClick}
            data-testid={`tab-writeoff-${tab.id}`}
            className={buttonClasses({ variant: 'danger', size: 'sm', className: 'flex-1' })}
          >
            {t('action.writeOff')}
          </button>
        </div>
      </div>
    </Link>
  );
}
