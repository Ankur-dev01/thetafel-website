'use client';

import { useTranslations } from 'next-intl';
import StatusChip from '@/components/dashboard/ui/StatusChip';
import { formatDateLong } from '@/lib/dashboard/date/amsterdamDay';
import type { GuestSummary as GuestSummaryType, GuestNote } from '@/lib/dashboard/bookings/types';

type GuestSummaryProps = {
  summary: GuestSummaryType;
  guestNote: GuestNote | null;
  locale: 'nl' | 'en';
};

export default function GuestSummary({ summary, guestNote, locale }: GuestSummaryProps) {
  const t = useTranslations('dashboard.bookings.detail');

  const subLine =
    summary.visitsCount === 0
      ? t('guestSummary.firstVisit')
      : summary.lastCompletedVisitAt
        ? t('guestSummary.lastVisit', { date: formatDateLong(summary.lastCompletedVisitAt, locale) })
        : t('guestSummary.noPrior');

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3
          className="text-[14px] text-muted mb-1.5 font-semibold"
        >
          {t('guestSummary.title')}
        </h3>
        <div className="flex items-baseline gap-2">
          <span
            className="tf-display text-[56px] text-ink"
          >
            {summary.visitsCount}
          </span>
          <span
            className="text-[14px] text-muted font-medium"
          >
            {t('guestSummary.visitCount', { count: summary.visitsCount })}
          </span>
        </div>
        <p
          className="mt-1 text-[13px] text-muted font-light"
        >
          {subLine}
        </p>
        {summary.noShowCount > 0 && (
          <div className="mt-2">
            <StatusChip
              tone="warning"
              label={t('guestSummary.noShowChip', { count: summary.noShowCount })}
            />
          </div>
        )}
      </div>

      <div>
        <h3
          className="text-[14px] text-muted mb-1.5 font-semibold"
        >
          {t('guestNote.title')}
        </h3>
        {guestNote ? (
          <div>
            <p
              className="text-[14px] text-ink whitespace-pre-line leading-relaxed font-normal"
            >
              {guestNote.note}
            </p>
            <p
              className="mt-1.5 text-[12px] text-muted font-normal"
            >
              {t('guestNote.meta', {
                date: formatDateLong(guestNote.updatedAt, locale),
                name: guestNote.updatedByDisplayName ?? t('guestNote.defaultAuthor'),
              })}
            </p>
          </div>
        ) : (
          <div>
            <p
              className="text-[13px] text-muted font-light"
            >
              {t('guestNote.empty')}
            </p>
            <button
              type="button"
              disabled
              title={t('guestNote.addStubTooltip')}
              data-testid="detail-add-note-stub"
              className="tafel-tap mt-2 inline-flex h-10 items-center justify-center gap-2 px-4 rounded-full text-[14px] bg-paper ring-1 ring-inset ring-ink/15 text-muted cursor-not-allowed font-semibold"
            >
              {t('guestNote.addStub')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
