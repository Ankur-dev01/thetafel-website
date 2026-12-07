'use client';

/**
 * CalendarPopover — month grid for jumping straight to any day (Bookings, Past orders).
 *
 * Works purely on civil 'YYYY-MM-DD' strings (Europe/Amsterdam days), so it renders the same text on the
 * server and in every browser time zone. Weeks start on Monday (Dutch convention). Days outside min/max are
 * shown but disabled. Closes on Escape, on outside click and after a pick.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/dashboard/kit/Icon';

type Props = {
  /** Selected civil day. */
  value: string;
  /** Restaurant's today ('YYYY-MM-DD'), highlighted with a ring. */
  today: string;
  min?: string;
  max?: string;
  locale: 'nl' | 'en';
  onPick: (civil: string) => void;
  onClose: () => void;
};

function ym(civil: string): { y: number; m: number } {
  const [y, m] = civil.split('-').map(Number);
  return { y, m: m - 1 };
}

function civil(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
}

/** 0 = Monday … 6 = Sunday for the first day of the month. */
function mondayOffset(y: number, m: number): number {
  return (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
}

export default function CalendarPopover({ value, today, min, max, locale, onPick, onClose }: Props) {
  const start = ym(value);
  const [view, setView] = useState(start);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    function onDown(e: MouseEvent | TouchEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [onClose]);

  const intlLocale = locale === 'nl' ? 'nl-NL' : 'en-GB';
  const monthLabel = new Intl.DateTimeFormat(intlLocale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(view.y, view.m, 1)),
  );
  const weekdays = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(intlLocale, { weekday: 'short', timeZone: 'UTC' });
    // 2024-01-01 was a Monday.
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(Date.UTC(2024, 0, 1 + i))).replace('.', ''));
  }, [intlLocale]);

  const firstOfView = civil(view.y, view.m, 1);
  const lastOfView = civil(view.y, view.m, daysInMonth(view.y, view.m));
  const canPrev = !min || firstOfView > min;
  const canNext = !max || lastOfView < max;

  function shift(delta: number) {
    setView(({ y, m }) => {
      const n = m + delta;
      return { y: y + Math.floor(n / 12), m: ((n % 12) + 12) % 12 };
    });
  }

  const cells: Array<string | null> = [
    ...Array.from({ length: mondayOffset(view.y, view.m) }, () => null),
    ...Array.from({ length: daysInMonth(view.y, view.m) }, (_, i) => civil(view.y, view.m, i + 1)),
  ];

  const navBtn =
    'tafel-tap inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-sheet disabled:text-ink/25 disabled:hover:bg-transparent';

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={locale === 'nl' ? 'Kies een datum' : 'Pick a date'}
      data-testid="calendar-popover"
      className="absolute left-0 top-[calc(100%+8px)] z-40 w-[312px] rounded-block bg-paper p-4 shadow-[0_18px_50px_rgba(16,16,16,0.18)]"
    >
      <div className="flex items-center justify-between">
        <button
          type="button"
          className={navBtn}
          onClick={() => shift(-1)}
          disabled={!canPrev}
          aria-label={locale === 'nl' ? 'Vorige maand' : 'Previous month'}
        >
          <Icon name="chevL" size={18} />
        </button>
        <span className="text-[15px] font-semibold text-ink first-letter:uppercase" data-testid="calendar-month">
          {monthLabel}
        </span>
        <button
          type="button"
          className={navBtn}
          onClick={() => shift(1)}
          disabled={!canNext}
          aria-label={locale === 'nl' ? 'Volgende maand' : 'Next month'}
        >
          <Icon name="chevR" size={18} />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {weekdays.map((w) => (
          <span key={w} className="pb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            {w}
          </span>
        ))}
        {cells.map((c, i) => {
          if (!c) return <span key={`blank-${i}`} />;
          const disabled = (min && c < min) || (max && c > max);
          const selected = c === value;
          const isToday = c === today;
          return (
            <button
              key={c}
              type="button"
              disabled={!!disabled}
              onClick={() => onPick(c)}
              data-testid={`calendar-day-${c}`}
              aria-pressed={selected}
              className={[
                'tf-num tafel-tap h-9 rounded-full text-[13px] transition-colors',
                selected
                  ? 'bg-ink text-sheet'
                  : disabled
                    ? 'text-ink/25'
                    : 'text-ink hover:bg-tf-orange-soft',
                isToday && !selected ? 'ring-[1.5px] ring-inset ring-tf-orange' : '',
              ].join(' ')}
            >
              {Number(c.slice(8))}
            </button>
          );
        })}
      </div>

      {(!max || today <= max) && (!min || today >= min) && value !== today && (
        <button
          type="button"
          onClick={() => onPick(today)}
          className="mt-3 w-full rounded-full bg-sheet py-2 text-[13px] font-semibold text-ink transition-colors hover:bg-tf-orange-soft"
        >
          {locale === 'nl' ? 'Naar vandaag' : 'Go to today'}
        </button>
      )}
    </div>
  );
}
