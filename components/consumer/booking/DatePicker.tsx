// components/consumer/booking/DatePicker.tsx
//
// Month-grid calendar. Mondays-first (NL + EN convention). Day-of-week
// labels and month names come from Intl, not hardcoded translations.
//
// A cell is selectable when ALL of:
//   - date >= minDate (today, Europe/Amsterdam)
//   - date <= maxDate (today + bookingWindowDays)
//   - ISO day-of-week is in openDaysOfWeek
// Otherwise it renders muted and non-interactive.

'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronLeftIcon, ChevronRightIcon } from './GuestIcons';
import s from './guest.module.css';

interface Props {
  /** YYYY-MM-DD or null. */
  selectedDate: string | null;
  /** Called with YYYY-MM-DD when the user picks a day. */
  onSelect: (date: string) => void;
  /** Inclusive minimum bookable date (YYYY-MM-DD, Europe/Amsterdam). */
  minDate: string;
  /** Inclusive maximum bookable date (YYYY-MM-DD, Europe/Amsterdam). */
  maxDate: string;
  /** ISO weekdays the restaurant accepts reservations on (1=Mon .. 7=Sun). */
  openDaysOfWeek: number[];
  /** 'nl' or 'en' — used for day & month labels via Intl. */
  locale: string;
}

interface CellMeta {
  date: string;
  inMonth: boolean;
  isPast: boolean;
  isFuture: boolean;
  isClosed: boolean;
  isSelectable: boolean;
  isToday: boolean;
}

export function DatePicker({
  selectedDate,
  onSelect,
  minDate,
  maxDate,
  openDaysOfWeek,
  locale,
}: Props) {
  const t = useTranslations('booking.r1');

  const [visibleYM, setVisibleYM] = useState<{ year: number; month: number }>(() => {
    const [y, m] = minDate.split('-').map(Number);
    return { year: y, month: m };
  });

  const monthLabel = useMemo(() => {
    const probe = new Date(Date.UTC(visibleYM.year, visibleYM.month - 1, 1));
    return new Intl.DateTimeFormat(locale, {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'long',
    }).format(probe);
  }, [visibleYM, locale]);

  const dayHeaders = useMemo(() => buildIsoDayHeaders(locale), [locale]);

  const cells = useMemo(() => {
    const all = buildMonthGrid(visibleYM, minDate, maxDate, openDaysOfWeek);
    // Drop trailing weeks that hold no day of this month (purely visual:
    // avoids an empty sixth row under short months).
    let end = all.length;
    while (end > 7 && all.slice(end - 7, end).every((c) => !c.inMonth)) end -= 7;
    return all.slice(0, end);
  }, [visibleYM, minDate, maxDate, openDaysOfWeek]);

  const canPrev = isMonthAfter(visibleYM, monthOf(minDate));
  const canNext = isMonthBefore(visibleYM, monthOf(maxDate));

  function step(delta: -1 | 1) {
    setVisibleYM((cur) => {
      const d = new Date(Date.UTC(cur.year, cur.month - 1 + delta, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
    });
  }

  return (
    <div className={s.cal}>
      {/* Month navigation */}
      <div className={s.calHead}>
        <button
          type="button"
          onClick={() => canPrev && step(-1)}
          disabled={!canPrev}
          aria-label={t('prev_month')}
          className={s.iconBtn}
        >
          <ChevronLeftIcon size={18} />
        </button>
        <div aria-live="polite" className={s.calMonth}>
          {monthLabel}
        </div>
        <button
          type="button"
          onClick={() => canNext && step(1)}
          disabled={!canNext}
          aria-label={t('next_month')}
          className={s.iconBtn}
        >
          <ChevronRightIcon size={18} />
        </button>
      </div>

      {/* Day headers (Mon..Sun) */}
      <div className={s.calGrid}>
        {dayHeaders.map((label, i) => (
          <div key={i} className={`${s.calDow} ${i >= 5 ? s.calDowWeekend : ''}`}>
            {label.replace(/\.$/, '')}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div className={s.calGrid}>
        {cells.map((cell) => {
          if (!cell.inMonth) {
            return <div key={cell.date} aria-hidden="true" className={s.dayEmpty} />;
          }

          const isSelected = cell.date === selectedDate;
          const day = Number(cell.date.slice(-2));

          if (cell.isSelectable) {
            const cls = [s.day, cell.isToday ? s.dayToday : '', isSelected ? s.daySelected : '']
              .filter(Boolean)
              .join(' ');
            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => onSelect(cell.date)}
                aria-pressed={isSelected}
                className={cls}
              >
                {day}
              </button>
            );
          }

          // Closed weekday inside the bookable window gets a strike; past
          // and beyond-window days are simply muted.
          const showClosed = cell.isClosed && !cell.isPast && !cell.isFuture;
          return (
            <div
              key={cell.date}
              aria-disabled="true"
              title={cell.isClosed ? t('closed_day') : undefined}
              className={`${s.dayDisabled} ${showClosed ? s.dayClosed : ''}`}
            >
              {day}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className={s.calLegend} aria-hidden="true">
        <span className={s.calLegendItem}>
          <span className={s.legendToday} />
          {t('today')}
        </span>
        {openDaysOfWeek.length < 7 && (
          <span className={s.calLegendItem}>
            <span className={s.legendClosed} />
            {t('closed_day')}
          </span>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

function buildIsoDayHeaders(locale: string): string[] {
  // 2024-01-01 was a Monday; iterate 7 days starting from that Monday.
  const dtf = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short' });
  return Array.from({ length: 7 }, (_, i) => dtf.format(new Date(Date.UTC(2024, 0, 1 + i))));
}

function buildMonthGrid(
  ym: { year: number; month: number },
  minDate: string,
  maxDate: string,
  openDays: number[],
): CellMeta[] {
  const firstOfMonth = new Date(Date.UTC(ym.year, ym.month - 1, 1));
  // ISO day of week for the 1st (1=Mon..7=Sun)
  const isoDow = ((firstOfMonth.getUTCDay() + 6) % 7) + 1;
  const gridStart = new Date(firstOfMonth);
  gridStart.setUTCDate(firstOfMonth.getUTCDate() - (isoDow - 1));

  const todayLocal = todayInAmsterdam();
  const openSet = new Set(openDays);
  const out: CellMeta[] = [];

  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setUTCDate(gridStart.getUTCDate() + i);
    const ymd = d.toISOString().slice(0, 10);
    const inMonth = d.getUTCFullYear() === ym.year && d.getUTCMonth() === ym.month - 1;
    const isPast = ymd < minDate;
    const isFuture = ymd > maxDate;
    const dayOfWeek = ((d.getUTCDay() + 6) % 7) + 1;
    const isClosed = !openSet.has(dayOfWeek);
    out.push({
      date: ymd,
      inMonth,
      isPast,
      isFuture,
      isClosed,
      isSelectable: inMonth && !isPast && !isFuture && !isClosed,
      isToday: ymd === todayLocal,
    });
  }
  return out;
}

function todayInAmsterdam(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function monthOf(dateLocal: string): { year: number; month: number } {
  const [y, m] = dateLocal.split('-').map(Number);
  return { year: y, month: m };
}

function isMonthAfter(a: { year: number; month: number }, b: { year: number; month: number }) {
  return a.year > b.year || (a.year === b.year && a.month > b.month);
}

function isMonthBefore(a: { year: number; month: number }, b: { year: number; month: number }) {
  return a.year < b.year || (a.year === b.year && a.month < b.month);
}
