// Monthly report as an Excel sheet: one row per day plus a bold totals row.
// Same style as the guest and fee downloads. Pure.

import type { XlsxSheet } from '@/lib/export/xlsx'
import type { MonthlyReport } from './monthlyReport'

const LABELS = {
  nl: {
    sheet: 'Maandrapport',
    date: 'Datum',
    bookings: 'Reserveringen',
    covers: 'Gasten',
    cancelled: 'Geannuleerd',
    noShows: 'No-shows',
    orders: 'Bestellingen',
    revenue: 'Omzet betaalde bestellingen incl. btw',
    total: 'Totaal',
  },
  en: {
    sheet: 'Monthly report',
    date: 'Date',
    bookings: 'Bookings',
    covers: 'Guests',
    cancelled: 'Cancelled',
    noShows: 'No-shows',
    orders: 'Orders',
    revenue: 'Paid orders incl. VAT',
    total: 'Total',
  },
} as const

export function buildMonthlyReportSheet(report: MonthlyReport, locale: 'nl' | 'en', revenueIncluded: boolean): XlsxSheet {
  const l = LABELS[locale]
  const sum = { bookings: 0, covers: 0, cancelled: 0, noShows: 0, orders: 0, revenue: 0 }
  const rows = report.days.map((d) => {
    sum.bookings += d.bookings
    sum.covers += d.covers
    sum.cancelled += d.cancelled
    sum.noShows += d.noShows
    sum.orders += d.orders
    sum.revenue += d.revenueCents ?? 0
    return [
      d.date,
      d.bookings,
      d.covers,
      d.cancelled,
      d.noShows,
      d.orders,
      ...(revenueIncluded ? [d.revenueCents ?? 0] : []),
    ]
  })
  return {
    name: `${l.sheet} ${report.month}`,
    locale,
    columns: [
      { header: l.date, kind: 'date' },
      { header: l.bookings, kind: 'int' },
      { header: l.covers, kind: 'int' },
      { header: l.cancelled, kind: 'int' },
      { header: l.noShows, kind: 'int' },
      { header: l.orders, kind: 'int' },
      ...(revenueIncluded ? [{ header: l.revenue, kind: 'money' as const }] : []),
    ],
    rows,
    totals: [
      l.total,
      sum.bookings,
      sum.covers,
      sum.cancelled,
      sum.noShows,
      sum.orders,
      ...(revenueIncluded ? [sum.revenue] : []),
    ],
  }
}
