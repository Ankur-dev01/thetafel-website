import { amsterdamCivilDate } from '@/lib/dashboard/date/amsterdamDay'

const CIVIL_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MAX_DAYS_BACK = 730

/**
 * Validates a `?date=` for the past-orders view: a real "YYYY-MM-DD" date,
 * not after the restaurant's today and at most two years back. Returns the
 * restaurant's today for a missing value, null for anything invalid.
 */
export function parseHistoryDateParam(raw: string | null | undefined, now: Date = new Date()): string | null {
  const today = amsterdamCivilDate(now)
  if (!raw) return today
  if (!CIVIL_DATE_RE.test(raw)) return null
  const [y, m, d] = raw.split('-').map(Number)
  const asUtc = new Date(Date.UTC(y, m - 1, d))
  if (asUtc.getUTCFullYear() !== y || asUtc.getUTCMonth() !== m - 1 || asUtc.getUTCDate() !== d) return null
  if (raw > today) return null
  const min = new Date(`${today}T00:00:00Z`)
  min.setUTCDate(min.getUTCDate() - MAX_DAYS_BACK)
  if (asUtc < min) return null
  return raw
}

/** The civil date `days` away from `civilDate` (negative = earlier). */
export function shiftCivilDate(civilDate: string, days: number): string {
  const dt = new Date(`${civilDate}T00:00:00Z`)
  dt.setUTCDate(dt.getUTCDate() + days)
  return dt.toISOString().slice(0, 10)
}
