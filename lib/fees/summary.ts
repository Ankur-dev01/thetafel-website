// lib/fees/summary.ts — pure month maths for the "Transaction fees" views (no I/O).
//
// Month attribution (Europe/Amsterdam):
//   * a fee counts as COLLECTED in the month of collected_at
//   * a credit (owed_to_restaurant / partially_reversed) counts in the month of reversed_at
//   * a fee reversed before it was ever collected ('reversed', no collected_at) counts nowhere
// so a refund in a later month shows up as a credit there, and a statement that was already sent is
// never silently rewritten.

export type FeeRow = {
  id: string
  order_id: string | null
  base_cents: number
  total_fee_cents: number
  reversed_cents: number
  status: string
  created_at: string
  collected_at: string | null
  reversed_at: string | null
}

export type MonthRange = { month: string; startIso: string; endIso: string }

export type FeeTotals = { collectedCents: number; reversedCents: number; netCents: number }

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

const AMS = 'Europe/Amsterdam'

/** `YYYY-MM` of an instant in Amsterdam. */
export function amsterdamMonthOf(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: AMS, year: 'numeric', month: '2-digit' }).formatToParts(date)
  const y = parts.find((p) => p.type === 'year')!.value
  const m = parts.find((p) => p.type === 'month')!.value
  return `${y}-${m}`
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const idx = y * 12 + (m - 1) + delta
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`
}

/** Amsterdam wall-clock midnight of the 1st of `month`, as a UTC instant. */
function monthStartUtc(month: string): Date {
  const [y, m] = month.split('-').map(Number)
  // Probe the zone offset at that local midnight (handles DST) by correcting a UTC guess.
  const guess = Date.UTC(y, m - 1, 1, 0, 0, 0)
  const asAms = new Date(new Intl.DateTimeFormat('sv-SE', {
    timeZone: AMS, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(new Date(guess)).replace(' ', 'T') + 'Z').getTime()
  return new Date(guess - (asAms - guess))
}

export function monthRange(month: string): MonthRange {
  return { month, startIso: monthStartUtc(month).toISOString(), endIso: monthStartUtc(addMonths(month, 1)).toISOString() }
}

function inRange(iso: string | null, r: MonthRange): boolean {
  return !!iso && iso >= r.startIso && iso < r.endIso
}

/** A row belongs in the month's table if it was collected or credited in that month. */
export function rowTouchesMonth(row: FeeRow, r: MonthRange): boolean {
  return inRange(row.collected_at, r) || (!!row.collected_at && inRange(row.reversed_at, r))
}

export function summariseFees(rows: FeeRow[], r: MonthRange): FeeTotals {
  let collectedCents = 0
  let reversedCents = 0
  for (const row of rows) {
    if (inRange(row.collected_at, r)) collectedCents += row.total_fee_cents
    if (row.collected_at && inRange(row.reversed_at, r)) reversedCents += row.reversed_cents
  }
  return { collectedCents, reversedCents, netCents: collectedCents - reversedCents }
}

/** Date shown for a row in the month view. */
export function rowDate(row: FeeRow, r: MonthRange): string {
  if (inRange(row.collected_at, r)) return row.collected_at as string
  return (row.reversed_at ?? row.created_at) as string
}
