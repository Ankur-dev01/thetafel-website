'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';

type Props = {
  /** Selectable months, newest first ('YYYY-MM'). The first is the running month. */
  months: string[];
  locale: 'nl' | 'en';
  /** Plan includes revenue figures (Premium). */
  revenueIncluded: boolean;
};

/**
 * "Maandrapport" — pick a month and download it as PDF (to read or print) or
 * Excel (for the spreadsheet or the accountant). Plain links to the report route, so the
 * browser handles the download and nothing heavy loads with the page.
 */
export default function MonthlyReportCard({ months, locale, revenueIncluded }: Props) {
  const t = useTranslations('dashboard.insights.report');
  // Default to last month: a finished month is what most owners want to send on.
  const [month, setMonth] = useState(months[1] ?? months[0]);

  const monthLabel = (m: string) => {
    const s = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${m}-15T12:00:00Z`));
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  const href = (format: 'pdf' | 'xlsx') =>
    `/api/dashboard/reports/monthly?month=${month}&format=${format}&locale=${locale}`;

  return (
    <section className="mt-4 rounded-block bg-ink p-5 text-sheet md:p-6" data-testid="insights-monthly-report">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-[520px]">
          <h2 className="tf-display text-[30px] text-sheet md:text-[36px]">{t('title')}</h2>
          <p className="mt-1 text-[14px] text-muted-on-dark">
            {revenueIncluded ? t('bodyPremium') : t('bodyPlus')}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-on-dark">
              {t('month')}
            </span>
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              data-testid="report-month"
              className="h-10 rounded-full border-0 bg-sheet pl-4 pr-9 text-[14px] font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-tf-orange"
            >
              {months.map((m, i) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                  {i === 0 ? ` (${t('soFar')})` : ''}
                </option>
              ))}
            </select>
          </label>
          <a
            href={href('pdf')}
            download
            data-testid="report-download-pdf"
            className={buttonClasses({ variant: 'accent', size: 'sm' })}
          >
            <Icon name="download" size={18} />
            {t('pdf')}
          </a>
          <a
            href={href('xlsx')}
            download
            data-testid="report-download-xlsx"
            className={buttonClasses({ variant: 'light', size: 'sm' })}
          >
            <Icon name="download" size={18} />
            {t('xlsx')}
          </a>
        </div>
      </div>
    </section>
  );
}
