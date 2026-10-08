'use client';

/**
 * DateNav — day-navigator strip for Bookings and Insights.
 * Locale-aware label: "vandaag" / "morgen" / "za 25 jul" (Dutch default).
 *
 * Hydration-safe by construction: "today" is the Europe/Amsterdam civil date, never the runtime's own
 * time zone, and the label is formatted from a UTC-constructed date. The server (UTC) and any browser
 * (any time zone) therefore render the same text. Pass `today` from the server (it is a plain
 * 'YYYY-MM-DD' string) so the first client render cannot differ from the server render either, not even
 * in the second around midnight. (Sentry: "Hydration failed…" on /dashboard/bookings, fixed in ADMIN-1.)
 *
 * The `date` / `min` / `max` props and the `onChange` Dates keep their existing meaning: a local-midnight
 * Date for a civil day, read back through the local getters.
 */

import { amsterdamCivilDate } from '@/lib/dashboard/date/amsterdamDay';

type DateNavProps = {
  date: Date;
  onChange: (newDate: Date) => void;
  min?: Date;
  max?: Date;
  locale?: 'nl' | 'en';
  /** Today's civil date in Europe/Amsterdam ('YYYY-MM-DD'). Pass it from the server. */
  today?: string;
};

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

function addDays(d: Date, days: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + days);
  return c;
}

/** The civil day a local-midnight Date stands for (local getters, as the Date was built locally). */
function civilOf(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function civilToUtcMs(civil: string): number {
  const [y, m, d] = civil.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** A local-midnight Date for a civil day (what the parent hands in and expects back). */
function localDateFromCivil(civil: string): Date {
  const [y, m, d] = civil.split('-').map(Number);
  const date = new Date();
  date.setFullYear(y, m - 1, d);
  date.setHours(0, 0, 0, 0);
  return date;
}

function dayLabel(civil: string, todayCivil: string, locale: 'nl' | 'en'): string {
  const diffDays = Math.round((civilToUtcMs(civil) - civilToUtcMs(todayCivil)) / 86400000);
  if (diffDays === 0) return locale === 'nl' ? 'vandaag' : 'today';
  if (diffDays === 1) return locale === 'nl' ? 'morgen' : 'tomorrow';
  if (diffDays === -1) return locale === 'nl' ? 'gisteren' : 'yesterday';
  return new Intl.DateTimeFormat(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC', // the date below is UTC midnight of the civil day: same text in every time zone
  }).format(new Date(civilToUtcMs(civil)));
}

export default function DateNav({
  date,
  onChange,
  min,
  max,
  locale = 'nl',
  today,
}: DateNavProps) {
  const current = startOfDay(date);
  const currentCivil = civilOf(current);
  const todayCivil = today ?? amsterdamCivilDate(new Date());

  const prevDisabled = min ? civilOf(addDays(current, -1)) < civilOf(startOfDay(min)) : false;
  const nextDisabled = max ? civilOf(addDays(current, 1)) > civilOf(startOfDay(max)) : false;
  const isToday = currentCivil === todayCivil;

  const arrowClass =
    'tafel-tap p-2 rounded-full text-[#1e1508] hover:bg-[#f0e8d8] transition-colors disabled:opacity-40';

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(addDays(current, -1))}
        disabled={prevDisabled}
        className={arrowClass}
        aria-label={locale === 'nl' ? 'Vorige dag' : 'Previous day'}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.6 5.5L8.2 12l6.3 6.4" />
        </svg>
      </button>

      <span
        className="min-w-[110px] text-center text-[15px] text-[#1e1508] capitalize"
        style={{ fontFamily: 'var(--font-jost), Jost, sans-serif', fontWeight: 700 }}
      >
        {dayLabel(currentCivil, todayCivil, locale)}
      </span>

      <button
        type="button"
        onClick={() => onChange(addDays(current, 1))}
        disabled={nextDisabled}
        className={arrowClass}
        aria-label={locale === 'nl' ? 'Volgende dag' : 'Next day'}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9.4 5.6l6.4 6.4-6.3 6.4" />
        </svg>
      </button>

      {!isToday && (
        <button
          type="button"
          onClick={() => onChange(localDateFromCivil(todayCivil))}
          className="tafel-tap px-3 py-1.5 rounded-full text-[11px] uppercase tracking-[0.1em] bg-[#f5ede0] text-[#1e1508]"
          style={{ fontFamily: 'var(--font-jost), Jost, sans-serif', fontWeight: 600 }}
        >
          {locale === 'nl' ? 'Vandaag' : 'Today'}
        </button>
      )}
    </div>
  );
}
