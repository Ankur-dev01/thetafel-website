// Formatting helpers. Locale + timezone match the website (Europe/Amsterdam,
// nl-NL by default; en falls back to en-GB for consistent digit grouping).

const TZ = 'Europe/Amsterdam';

export function formatEuros(cents: number, locale: 'nl' | 'en' = 'nl'): string {
  const euros = (cents ?? 0) / 100;
  try {
    return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(euros);
  } catch {
    return `€ ${euros.toFixed(2)}`;
  }
}

/** A price as it goes into an input field: "7,50" in Dutch, "7.50" in English. */
export function centsForInput(cents: number, language: string | undefined): string {
  const text = (cents / 100).toFixed(2);
  return language?.startsWith('en') ? text : text.replace('.', ',');
}

export function formatEurosCompact(cents: number, locale: 'nl' | 'en' = 'nl'): string {
  const euros = (cents ?? 0) / 100;
  try {
    return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(euros);
  } catch {
    return `€ ${Math.round(euros)}`;
  }
}

export function formatTime(iso: string | null | undefined, locale: 'nl' | 'en' = 'nl'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: TZ,
      hourCycle: 'h23',
    }).format(d);
  } catch {
    return d.toISOString().slice(11, 16);
  }
}

export function formatCount(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

// Relative times live in lib/time/restaurantTime.ts. `relativeMinutes` takes
// the APP language and has no default on purpose: a silent 'nl' default is
// what showed "over 48 u" in the English app (APP-8).
export { minutesUntil, relativeMinutes } from '@/lib/time/restaurantTime';
