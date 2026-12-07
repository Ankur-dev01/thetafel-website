// Monthly report as CSV (one row per day + a totals row). Same Dutch-Excel style
// as the guest and fee exports: UTF-8 BOM, `;` separator, CRLF, formula-safe. Pure.

import { CSV_BOM, csvRow } from '@/lib/dashboard/guests/csv'
import type { MonthlyReport } from './monthlyReport'

const LABELS = {
  nl: {
    date: 'Datum',
    bookings: 'Reserveringen',
    covers: 'Gasten',
    cancelled: 'Geannuleerd',
    noShows: 'No-shows',
    orders: 'Bestellingen',
    revenue: 'Omzet betaalde bestellingen incl. btw (EUR)',
    total: 'Totaal',
  },
  en: {
    date: 'Date',
    bookings: 'Bookings',
    covers: 'Guests',
    cancelled: 'Cancelled',
    noShows: 'No-shows',
    orders: 'Orders',
    revenue: 'Paid orders incl. VAT (EUR)',
    total: 'Total',
  },
} as const

/** `12,50` in Dutch, `12.50` in English: a plain number column, no currency sign. */
function euros(cents: number, locale: 'nl' | 'en'): string {
  const s = (cents / 100).toFixed(2)
  return locale === 'nl' ? s.replace('.', ',') : s
}

export function buildMonthlyReportCsv(report: MonthlyReport, locale: 'nl' | 'en', revenueIncluded: boolean): string {
  const l = LABELS[locale]
  const head = [l.date, l.bookings, l.covers, l.cancelled, l.noShows, l.orders, ...(revenueIncluded ? [l.revenue] : [])]
  const lines = [csvRow(head)]
  const sum = { bookings: 0, covers: 0, cancelled: 0, noShows: 0, orders: 0, revenue: 0 }
  for (const d of report.days) {
    sum.bookings += d.bookings
    sum.covers += d.covers
    sum.cancelled += d.cancelled
    sum.noShows += d.noShows
    sum.orders += d.orders
    sum.revenue += d.revenueCents ?? 0
    lines.push(
      csvRow([
        d.date,
        d.bookings,
        d.covers,
        d.cancelled,
        d.noShows,
        d.orders,
        ...(revenueIncluded ? [euros(d.revenueCents ?? 0, locale)] : []),
      ]),
    )
  }
  lines.push(
    csvRow([
      l.total,
      sum.bookings,
      sum.covers,
      sum.cancelled,
      sum.noShows,
      sum.orders,
      ...(revenueIncluded ? [euros(sum.revenue, locale)] : []),
    ]),
  )
  return CSV_BOM + lines.join('\r\n') + '\r\n'
}
