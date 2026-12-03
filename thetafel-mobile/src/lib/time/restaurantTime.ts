// Restaurant-time helpers (APP-8).
//
// Every "which day is it" / "what time of day is it" decision in the app is
// made in the RESTAURANT's timezone, never the phone's. A manager in India
// looking at an Amsterdam restaurant at 20:30 Amsterdam time (01:00 IST next
// day) must still see Amsterdam's "today", Amsterdam's lunch/dinner split and
// Amsterdam's date headers.
//
// The API does not expose a per-restaurant timezone yet (the platform is
// Amsterdam-only: see lib/dashboard/date/amsterdamDay.ts on the website), so
// callers pass `restaurantTimeZone(me)` which falls back to Europe/Amsterdam.
//
// This module is dependency-free on purpose: the unit specs import it
// directly with `node --test` (Node strips the types), no bundler involved.

export const DEFAULT_RESTAURANT_TZ = 'Europe/Amsterdam';

export type AppLocale = 'nl' | 'en';

/** Civil date 'YYYY-MM-DD'. */
export type CivilDate = string;

/** The restaurant's IANA timezone, or Europe/Amsterdam when the server does not send one. */
export function restaurantTimeZone(
  me: { restaurant?: { timezone?: string | null } | null } | null | undefined,
): string {
  const tz = me?.restaurant?.timezone;
  return typeof tz === 'string' && tz.length > 0 ? tz : DEFAULT_RESTAURANT_TZ;
}

type WallClock = { year: number; month: number; day: number; hour: number; minute: number };

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function wallClock(instant: Date | string | number, timeZone: string): WallClock {
  const d = instant instanceof Date ? instant : new Date(instant);
  let fmt = partsFormatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    partsFormatters.set(timeZone, fmt);
  }
  const out: Record<string, number> = {};
  for (const p of fmt.formatToParts(d)) {
    if (p.type !== 'literal') out[p.type] = parseInt(p.value, 10);
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    // Some engines render midnight as "24" even with h23.
    hour: out.hour === 24 ? 0 : out.hour,
    minute: out.minute,
  };
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** The civil date of `instant` in `timeZone`. */
export function civilDateIn(instant: Date | string | number, timeZone: string): CivilDate {
  const w = wallClock(instant, timeZone);
  return `${w.year}-${pad(w.month)}-${pad(w.day)}`;
}

/** Today's civil date in the restaurant's timezone. */
export function restaurantToday(timeZone: string, now: Date = new Date()): CivilDate {
  return civilDateIn(now, timeZone);
}

/** Hour (0–23) and minute of `instant` on the restaurant's wall clock. */
export function wallTimeIn(
  instant: Date | string | number,
  timeZone: string,
): { hour: number; minute: number } {
  const w = wallClock(instant, timeZone);
  return { hour: w.hour, minute: w.minute };
}

function parseCivil(civil: CivilDate): { y: number; m: number; d: number } {
  const [y, m, d] = civil.split('-').map((s) => parseInt(s, 10));
  return { y, m: m ?? 1, d: d ?? 1 };
}

/** Calendar arithmetic on a civil date. Independent of any timezone (and of DST). */
export function addDays(civil: CivilDate, days: number): CivilDate {
  const { y, m, d } = parseCivil(civil);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Whole days from `from` to `to` (both civil dates). */
export function daysBetween(from: CivilDate, to: CivilDate): number {
  const a = parseCivil(from);
  const b = parseCivil(to);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);
}

export type RelativeDay = 'today' | 'tomorrow' | 'yesterday' | null;

/** 'today' / 'tomorrow' / 'yesterday' relative to the restaurant's today, else null. */
export function relativeDay(civil: CivilDate, todayCivil: CivilDate): RelativeDay {
  const diff = daysBetween(todayCivil, civil);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  return null;
}

function localeTag(locale: AppLocale): string {
  return locale === 'en' ? 'en-GB' : 'nl-NL';
}

/**
 * Format a civil date (no instant, no timezone): "Friday 4 December" /
 * "vrijdag 4 december" (long) or "Fri 4 Dec" / "vr 4 dec" (short). Formatted
 * at UTC noon in UTC, so the phone's timezone can never shift the day.
 */
export function formatCivilDate(
  civil: CivilDate,
  locale: AppLocale,
  style: 'long' | 'short' = 'long',
): string {
  const { y, m, d } = parseCivil(civil);
  const at = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat(localeTag(locale), {
    timeZone: 'UTC',
    weekday: style,
    day: 'numeric',
    month: style,
  })
    .format(at)
    .replace(/\./g, '');
}

/** Date of an instant on the restaurant's calendar, formatted like formatCivilDate. */
export function formatDateIn(
  instant: Date | string | number,
  timeZone: string,
  locale: AppLocale,
  style: 'long' | 'short' = 'long',
): string {
  return formatCivilDate(civilDateIn(instant, timeZone), locale, style);
}

/** "HH:mm" (24h) on the restaurant's wall clock. */
export function formatTimeIn(instant: Date | string | number, timeZone: string): string {
  const { hour, minute } = wallTimeIn(instant, timeZone);
  return `${pad(hour)}:${pad(minute)}`;
}

/** Minutes from `now` until `instant` (negative when past). Timezone-free. */
export function minutesUntil(instant: Date | string | number, now: Date = new Date()): number {
  const t = (instant instanceof Date ? instant : new Date(instant)).getTime();
  if (Number.isNaN(t)) return NaN;
  return Math.round((t - now.getTime()) / 60000);
}

/**
 * Short relative time in the APP language (not the phone locale):
 * en "in 48h" / "3h ago" / "in 12m" / "now"; nl "over 48 u" / "3 u geleden".
 */
export function relativeMinutes(mins: number, locale: AppLocale): string {
  if (Number.isNaN(mins)) return '—';
  if (mins <= -60) {
    const h = Math.round(-mins / 60);
    return locale === 'en' ? `${h}h ago` : `${h} u geleden`;
  }
  if (mins <= -1) return locale === 'en' ? `${-mins}m ago` : `${-mins} min geleden`;
  if (mins === 0) return locale === 'en' ? 'now' : 'nu';
  if (mins < 60) return locale === 'en' ? `in ${mins}m` : `over ${mins} min`;
  const h = Math.round(mins / 60);
  return locale === 'en' ? `in ${h}h` : `over ${h} u`;
}
