import 'server-only'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { PDFDocument, PageSizes, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import type { MonthlyReport } from './monthlyReport'

/**
 * Monthly report PDF (A4). Page 1: headline numbers, revenue (Premium), top
 * dishes. Then a day-by-day table that runs onto further pages as needed.
 * Same bundled fonts and colours as the billing receipt PDF.
 */

const [PAGE_WIDTH, PAGE_HEIGHT] = PageSizes.A4
const MARGIN = 50
const CONTENT_W = PAGE_WIDTH - MARGIN * 2

const NIGHT = rgb(0x0f / 255, 0x0d / 255, 0x08 / 255)
const AMBER = rgb(0xd4 / 255, 0x82 / 255, 0x0a / 255)
const STONE = rgb(0x9c / 255, 0x8b / 255, 0x6a / 255)
const CREAM = rgb(0xfd / 255, 0xfa / 255, 0xf5 / 255)
const WARM = rgb(0xf8 / 255, 0xf2 / 255, 0xe6 / 255)

type Locale = 'nl' | 'en'

const COPY = {
  nl: {
    title: 'Maandrapport',
    soFar: 'tot en met',
    generated: 'Gemaakt op',
    bookings: 'Reserveringen',
    covers: 'Gasten',
    avgParty: 'Gem. groepsgrootte',
    cancelled: 'Geannuleerd',
    noShows: 'No-shows',
    orders: 'Bestellingen',
    qr: 'Aan tafel (QR)',
    takeaway: 'Afhalen',
    aov: 'Gem. bestelwaarde',
    busiestDay: 'Drukste dag',
    busiestHour: 'Drukste uur (bestellingen)',
    revenue: 'Omzet',
    ordersGross: 'Betaalde bestellingen (incl. btw)',
    ordersVat: 'Waarvan btw',
    ordersNet: 'Betaalde bestellingen (excl. btw)',
    deposits: 'Ingehouden aanbetalingen',
    total: 'Totaal',
    topDishes: 'Best verkochte gerechten',
    perDay: 'Per dag',
    date: 'Datum',
    dayOrders: 'Bestel.',
    dayRevenue: 'Omzet',
    none: 'Geen gegevens in deze maand.',
    note: 'Alle cijfers komen uit je eigen reserveringen en bestellingen in The Tafel. Tijden in Nederlandse tijd. Geannuleerde reserveringen tellen niet mee bij reserveringen en gasten. Geannuleerde en terugbetaalde bestellingen tellen niet mee.',
    revenueLocked: 'Omzetcijfers zitten in het Premium-abonnement.',
    page: 'Pagina',
  },
  en: {
    title: 'Monthly report',
    soFar: 'up to and including',
    generated: 'Generated on',
    bookings: 'Bookings',
    covers: 'Guests',
    avgParty: 'Avg. party size',
    cancelled: 'Cancelled',
    noShows: 'No-shows',
    orders: 'Orders',
    qr: 'At the table (QR)',
    takeaway: 'Takeaway',
    aov: 'Avg. order value',
    busiestDay: 'Busiest day',
    busiestHour: 'Busiest hour (orders)',
    revenue: 'Revenue',
    ordersGross: 'Paid orders (incl. VAT)',
    ordersVat: 'Of which VAT',
    ordersNet: 'Paid orders (excl. VAT)',
    deposits: 'Deposits kept',
    total: 'Total',
    topDishes: 'Best-selling dishes',
    perDay: 'Per day',
    date: 'Date',
    dayOrders: 'Orders',
    dayRevenue: 'Revenue',
    none: 'No data this month.',
    note: 'All numbers come from your own bookings and orders in The Tafel. Times in Dutch time. Cancelled bookings are left out of bookings and guests. Cancelled and refunded orders are left out.',
    revenueLocked: 'Revenue figures are part of the Premium plan.',
    page: 'Page',
  },
} as const

let cachedFonts: { black: Uint8Array; regular: Uint8Array; bold: Uint8Array } | null = null
async function loadFonts() {
  if (cachedFonts) return cachedFonts
  const dir = path.join(process.cwd(), 'lib/consumer/privacy/fonts')
  const [black, regular, bold] = await Promise.all([
    fs.readFile(path.join(dir, 'Raleway-Black.ttf')),
    fs.readFile(path.join(dir, 'Jost-Regular.ttf')),
    fs.readFile(path.join(dir, 'Jost-Bold.ttf')),
  ])
  cachedFonts = { black, regular, bold }
  return cachedFonts
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
      lines.push(current)
      current = w
    } else current = candidate
  }
  if (current) lines.push(current)
  return lines.length ? lines : ['']
}

/** Trim text with an ellipsis so it fits `maxWidth`. */
function fit(text: string, font: PDFFont, size: number, maxWidth: number): string {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text
  let t = text
  while (t.length > 1 && font.widthOfTextAtSize(`${t}…`, size) > maxWidth) t = t.slice(0, -1)
  return `${t}…`
}

export async function renderMonthlyReportPdf(input: {
  report: MonthlyReport
  restaurantName: string
  locale: Locale
  /** Plan has revenue insights (Premium). */
  revenueIncluded: boolean
  generatedAt: Date
}): Promise<Uint8Array> {
  const { report, restaurantName, locale, revenueIncluded } = input
  const t = COPY[locale]
  const intl = locale === 'en' ? 'en-GB' : 'nl-NL'
  const fonts = await loadFonts()
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(`${t.title} ${report.month} — ${restaurantName}`)
  doc.setProducer('The Tafel')
  const black = await doc.embedFont(fonts.black)
  const regular = await doc.embedFont(fonts.regular)
  const bold = await doc.embedFont(fonts.bold)

  const nf = new Intl.NumberFormat(intl)
  const money = (cents: number) => new Intl.NumberFormat(intl, { style: 'currency', currency: 'EUR' }).format(cents / 100)
  const pct = (v: number | null) => (v === null ? '—' : `${(v * 100).toLocaleString(intl, { maximumFractionDigits: 1 })}%`)
  const asDate = (d: string) => new Date(`${d}T12:00:00Z`)
  const monthTitle = new Intl.DateTimeFormat(intl, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(asDate(report.from))
  const longDate = new Intl.DateTimeFormat(intl, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  const dayRow = new Intl.DateTimeFormat(intl, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
  const weekdayName = (w: number) =>
    new Intl.DateTimeFormat(intl, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 4 + w)))

  const pages: PDFPage[] = []
  let page = doc.addPage(PageSizes.A4)
  pages.push(page)
  let y = PAGE_HEIGHT - MARGIN

  const newPage = () => {
    page = doc.addPage(PageSizes.A4)
    pages.push(page)
    y = PAGE_HEIGHT - MARGIN
  }
  const ensure = (h: number) => {
    if (y - h < MARGIN + 30) newPage()
  }
  const text = (s: string, x: number, size: number, font: PDFFont, color = NIGHT) =>
    page.drawText(s, { x, y, size, font, color })
  const right = (s: string, xRight: number, size: number, font: PDFFont, color = NIGHT) =>
    page.drawText(s, { x: xRight - font.widthOfTextAtSize(s, size), y, size, font, color })

  // ── Header ────────────────────────────────────────────────────────────────
  y -= 12
  text('THE TAFEL', MARGIN, 12, bold, AMBER)
  y -= 34
  text(t.title, MARGIN, 26, black)
  y -= 24
  const capMonth = monthTitle.charAt(0).toUpperCase() + monthTitle.slice(1)
  text(fit(`${restaurantName}  ·  ${capMonth}`, bold, 13, CONTENT_W), MARGIN, 13, bold)
  y -= 16
  const sub = report.partial ? `${t.soFar} ${longDate.format(asDate(report.to))}  ·  ` : ''
  text(`${sub}${t.generated} ${new Intl.DateTimeFormat(intl, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }).format(input.generatedAt)}`, MARGIN, 9.5, regular, STONE)
  y -= 26

  // ── Stat tiles (3 per row) ──────────────────────────────────────────────────
  const tile = (x: number, w: number, label: string, value: string) => {
    page.drawRectangle({ x, y: y - 50, width: w, height: 56, color: WARM })
    page.drawText(label, { x: x + 10, y: y - 10, size: 8.5, font: bold, color: STONE })
    page.drawText(fit(value, black, 18, w - 20), { x: x + 10, y: y - 38, size: 18, font: black, color: NIGHT })
  }
  const tileRow = (items: Array<[string, string]>) => {
    ensure(70)
    const gap = 8
    const w = (CONTENT_W - gap * 2) / 3
    items.forEach(([l, v], i) => {
      if (l) tile(MARGIN + i * (w + gap), w, l, v)
    })
    y -= 64
  }

  const b = report.bookings
  const o = report.orders
  const sectionTitle = (s: string) => {
    ensure(40)
    y -= 6
    text(s.toUpperCase(), MARGIN, 10.5, bold, AMBER)
    y -= 12
  }

  sectionTitle(t.bookings)
  tileRow([
    [t.bookings, nf.format(b.total)],
    [t.covers, nf.format(b.covers)],
    [t.avgParty, b.averagePartySize === null ? '—' : b.averagePartySize.toLocaleString(intl, { maximumFractionDigits: 1 })],
  ])
  tileRow([
    [t.cancelled, `${nf.format(b.cancelled)}  (${pct(b.cancellationRate)})`],
    [t.noShows, `${nf.format(b.noShows)}  (${pct(b.noShowRate)})`],
    [t.busiestDay, report.busiestWeekday === null ? '—' : weekdayName(report.busiestWeekday)],
  ])

  sectionTitle(t.orders)
  tileRow([
    [t.orders, nf.format(o.total)],
    [t.qr, nf.format(o.qr)],
    [t.takeaway, nf.format(o.takeaway)],
  ])
  tileRow([
    [t.aov, o.averageOrderValueCents === null ? '—' : money(o.averageOrderValueCents)],
    [t.busiestHour, o.busiestHour === null ? '—' : `${String(o.busiestHour).padStart(2, '0')}:00`],
    ['', ''],
  ])

  // ── Revenue ───────────────────────────────────────────────────────────────
  sectionTitle(t.revenue)
  if (revenueIncluded && report.revenue) {
    const r = report.revenue
    const line = (label: string, value: string, strong = false) => {
      ensure(18)
      const f = strong ? bold : regular
      text(label, MARGIN, 10.5, f)
      right(value, MARGIN + CONTENT_W, 10.5, f)
      y -= 17
    }
    line(t.ordersGross, money(r.ordersGrossCents))
    line(t.ordersVat, money(r.ordersVatCents))
    line(t.ordersNet, money(r.ordersNetCents))
    line(t.deposits, money(r.depositsCents))
    page.drawLine({ start: { x: MARGIN, y: y + 12 }, end: { x: MARGIN + CONTENT_W, y: y + 12 }, thickness: 0.6, color: STONE })
    line(t.total, money(r.totalInclCents), true)
  } else {
    text(t.revenueLocked, MARGIN, 10, regular, STONE)
    y -= 16
  }
  y -= 6

  // ── Top dishes ────────────────────────────────────────────────────────────
  sectionTitle(t.topDishes)
  if (report.topDishes.length === 0) {
    text(t.none, MARGIN, 10, regular, STONE)
    y -= 16
  } else {
    report.topDishes.forEach((d, i) => {
      ensure(16)
      text(`${i + 1}.`, MARGIN, 10, bold, STONE)
      text(fit(d.name, regular, 10.5, CONTENT_W - 90), MARGIN + 22, 10.5, regular)
      right(`${nf.format(d.quantity)}×`, MARGIN + CONTENT_W, 10.5, bold)
      y -= 15
    })
  }

  // ── Per-day table ─────────────────────────────────────────────────────────
  newPage()
  y -= 8
  sectionTitle(t.perDay)
  y -= 4
  const cols = revenueIncluded
    ? [
        { key: 'date', label: t.date, x: MARGIN + 6, align: 'left' as const },
        { key: 'bookings', label: t.bookings, x: MARGIN + 200, align: 'right' as const },
        { key: 'covers', label: t.covers, x: MARGIN + 260, align: 'right' as const },
        { key: 'cancelled', label: t.cancelled, x: MARGIN + 330, align: 'right' as const },
        { key: 'noShows', label: t.noShows, x: MARGIN + 390, align: 'right' as const },
        { key: 'orders', label: t.dayOrders, x: MARGIN + 435, align: 'right' as const },
        { key: 'revenue', label: t.dayRevenue, x: MARGIN + CONTENT_W - 6, align: 'right' as const },
      ]
    : [
        { key: 'date', label: t.date, x: MARGIN + 6, align: 'left' as const },
        { key: 'bookings', label: t.bookings, x: MARGIN + 240, align: 'right' as const },
        { key: 'covers', label: t.covers, x: MARGIN + 310, align: 'right' as const },
        { key: 'cancelled', label: t.cancelled, x: MARGIN + 390, align: 'right' as const },
        { key: 'noShows', label: t.noShows, x: MARGIN + 450, align: 'right' as const },
        { key: 'orders', label: t.dayOrders, x: MARGIN + CONTENT_W - 6, align: 'right' as const },
      ]
  const header = () => {
    page.drawRectangle({ x: MARGIN, y: y - 6, width: CONTENT_W, height: 20, color: NIGHT })
    for (const c of cols) {
      if (c.align === 'left') text(c.label, c.x, 8.5, bold, CREAM)
      else right(c.label, c.x, 8.5, bold, CREAM)
    }
    y -= 20
  }
  header()
  report.days.forEach((d, i) => {
    if (y - 16 < MARGIN + 30) {
      newPage()
      header()
    }
    if (i % 2 === 1) page.drawRectangle({ x: MARGIN, y: y - 5, width: CONTENT_W, height: 16, color: WARM })
    const values: Record<string, string> = {
      date: dayRow.format(asDate(d.date)),
      bookings: nf.format(d.bookings),
      covers: nf.format(d.covers),
      cancelled: nf.format(d.cancelled),
      noShows: nf.format(d.noShows),
      orders: nf.format(d.orders),
      revenue: d.revenueCents === null ? '—' : money(d.revenueCents),
    }
    for (const c of cols) {
      if (c.align === 'left') text(values[c.key], c.x, 9.5, regular)
      else right(values[c.key], c.x, 9.5, regular)
    }
    y -= 16
  })

  y -= 18
  for (const l of wrap(t.note, regular, 8.5, CONTENT_W)) {
    ensure(12)
    text(l, MARGIN, 8.5, regular, STONE)
    y -= 11
  }

  // Footer with page numbers.
  pages.forEach((p, i) => {
    const label = `${restaurantName}  ·  ${t.title} ${report.month}  ·  ${t.page} ${i + 1}/${pages.length}`
    p.drawText(fit(label, regular, 8, CONTENT_W), { x: MARGIN, y: MARGIN - 18, size: 8, font: regular, color: STONE })
  })

  return doc.save()
}
