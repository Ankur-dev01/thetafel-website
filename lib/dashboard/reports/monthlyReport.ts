/**
 * Monthly restaurant report (Insights → "Maandrapport"). PURE: takes the same
 * rows the Insights page reads for one calendar month and turns them into the
 * numbers the PDF and CSV print. No I/O, no clock, nothing invented — every
 * number is counted from this restaurant's own bookings and orders.
 *
 * Revenue (orders paid, VAT, deposits kept) is a Premium insight on the
 * Insights page, so it is only filled in when `includeRevenue` is true.
 */

import {
  civilDay,
  computeOccupancy,
  computeOrders,
  computeRates,
  computeRevenue,
  computeTopDishes,
  dayRange,
  type DishRow,
  type InsightBooking,
  type InsightOrder,
} from '@/lib/dashboard/insights/compute'

export const MONTH_PARAM_RE = /^\d{4}-(0[1-9]|1[0-2])$/

/** Inclusive civil-day bounds of a 'YYYY-MM' month. */
export function monthBounds(month: string): { from: string; to: string; days: number } {
  const [y, m] = month.split('-').map(Number)
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${month}-01`, to: `${month}-${String(days).padStart(2, '0')}`, days }
}

/** 'YYYY-MM' for the Amsterdam month containing `civilToday`. */
export function monthOfCivil(civilToday: string): string {
  return civilToday.slice(0, 7)
}

/** The month before 'YYYY-MM'. */
export function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

/**
 * Months a report can be made for, newest first: the current month (so far)
 * and the 23 before it — the same two-year window as Past orders.
 */
export function reportMonths(civilToday: string, count = 24): string[] {
  const out: string[] = []
  let m = monthOfCivil(civilToday)
  for (let i = 0; i < count; i++) {
    out.push(m)
    m = previousMonth(m)
  }
  return out
}

/** True when `month` is a valid 'YYYY-MM' inside reportMonths(civilToday). */
export function isReportableMonth(month: string, civilToday: string): boolean {
  return MONTH_PARAM_RE.test(month) && reportMonths(civilToday).includes(month)
}

export type ReportDay = {
  date: string
  bookings: number
  covers: number
  cancelled: number
  noShows: number
  orders: number
  /** Paid orders incl. VAT (Premium only, else null). */
  revenueCents: number | null
}

export type MonthlyReport = {
  month: string
  from: string
  /** Last day counted: the month's end, or today for the running month. */
  to: string
  partial: boolean
  bookings: {
    total: number
    covers: number
    cancelled: number
    cancellationRate: number | null
    noShows: number
    noShowRate: number | null
    averagePartySize: number | null
  }
  orders: {
    total: number
    qr: number
    takeaway: number
    paid: number
    averageOrderValueCents: number | null
    busiestHour: number | null
  }
  busiestWeekday: number | null
  topDishes: DishRow[]
  revenue: null | {
    ordersGrossCents: number
    ordersVatCents: number
    ordersNetCents: number
    depositsCents: number
    totalInclCents: number
  }
  days: ReportDay[]
}

export function buildMonthlyReport(input: {
  month: string
  civilToday: string
  bookings: InsightBooking[]
  orders: InsightOrder[]
  locale: 'nl' | 'en'
  includeRevenue: boolean
}): MonthlyReport {
  const { month, civilToday, bookings, orders, locale, includeRevenue } = input
  const bounds = monthBounds(month)
  const partial = civilToday >= bounds.from && civilToday < bounds.to
  const to = partial ? civilToday : bounds.to
  const from = bounds.from

  const occ = computeOccupancy(bookings, from, to)
  const rates = computeRates(bookings)
  const ord = computeOrders(orders)
  const dishes = computeTopDishes(orders, locale)
  const revenue = includeRevenue ? computeRevenue(orders, bookings, from, to) : null

  const byDay = new Map<string, ReportDay>(
    dayRange(from, to).map((d) => [
      d,
      { date: d, bookings: 0, covers: 0, cancelled: 0, noShows: 0, orders: 0, revenueCents: includeRevenue ? 0 : null },
    ]),
  )
  for (const b of bookings) {
    const row = byDay.get(civilDay(b.slot_time))
    if (!row) continue
    if (b.status === 'cancelled') {
      row.cancelled += 1
      continue
    }
    row.bookings += 1
    row.covers += b.party_size
    if (b.status === 'no_show') row.noShows += 1
  }
  for (const o of orders) {
    const row = byDay.get(civilDay(o.created_at))
    if (!row) continue
    if (o.status !== 'cancelled' && o.status !== 'refunded') row.orders += 1
  }
  if (revenue) {
    for (const d of revenue.days) {
      const row = byDay.get(d.date)
      if (row) row.revenueCents = d.ordersGrossCents
    }
  }

  return {
    month,
    from,
    to,
    partial,
    bookings: {
      total: occ.totalBookings,
      covers: occ.totalCovers,
      cancelled: rates.cancelled,
      cancellationRate: rates.cancellationRate,
      noShows: rates.noShows,
      noShowRate: rates.noShowRate,
      averagePartySize: occ.totalBookings > 0 ? occ.totalCovers / occ.totalBookings : null,
    },
    orders: {
      total: ord.total,
      qr: ord.qr,
      takeaway: ord.takeaway,
      paid: ord.paidOrders,
      averageOrderValueCents: ord.averageOrderValueCents,
      busiestHour: ord.busiestHour,
    },
    busiestWeekday: occ.busiestWeekday,
    topDishes: dishes.top,
    revenue: revenue
      ? {
          ordersGrossCents: revenue.ordersGrossCents,
          ordersVatCents: revenue.ordersVatCents,
          ordersNetCents: revenue.ordersNetCents,
          depositsCents: revenue.depositsCents,
          totalInclCents: revenue.totalInclCents,
        }
      : null,
    days: [...byDay.values()],
  }
}
