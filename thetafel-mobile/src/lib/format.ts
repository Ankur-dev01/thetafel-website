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

export function minutesUntil(iso: string, now: Date = new Date()): number {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return NaN;
  return Math.round((t - now.getTime()) / 60000);
}

export function relativeMinutes(mins: number, locale: 'nl' | 'en' = 'nl'): string {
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
