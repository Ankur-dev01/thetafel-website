// The guest-list download (PRD §4.5) as an Excel sheet: one row per guest,
// headers in the dashboard's language, visits as numbers, spend as euros and
// dates as real dates. Pure; lib/export/xlsx.ts turns it into the file.

import type { XlsxSheet } from '@/lib/export/xlsx'

export type GuestExportInput = {
  name: string
  email: string | null
  phone: string | null
  visits: number
  lastVisit: string | null
  spendCents: number
  marketingConsent: boolean
  marketingConsentAt: string | null
  vip: boolean
}

export type GuestExportLabels = {
  sheet: string
  name: string
  email: string
  phone: string
  visits: string
  lastVisit: string
  totalSpend: string
  marketingConsent: string
  marketingConsentDate: string
  vip: string
  yes: string
  no: string
}

/** 'YYYY-MM-DD' in Amsterdam time, or null. */
export function amsterdamDay(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(d)
}

export function buildGuestSheet(
  rows: GuestExportInput[],
  labels: GuestExportLabels,
  opts: { includeVip: boolean; locale: 'nl' | 'en' },
): XlsxSheet {
  return {
    name: labels.sheet,
    locale: opts.locale,
    columns: [
      { header: labels.name, kind: 'text' },
      { header: labels.email, kind: 'text' },
      { header: labels.phone, kind: 'text' },
      { header: labels.visits, kind: 'int' },
      { header: labels.lastVisit, kind: 'date' },
      { header: labels.totalSpend, kind: 'money' },
      { header: labels.marketingConsent, kind: 'text' },
      { header: labels.marketingConsentDate, kind: 'date' },
      ...(opts.includeVip ? [{ header: labels.vip, kind: 'text' as const }] : []),
    ],
    rows: rows.map((r) => [
      r.name,
      r.email,
      r.phone,
      r.visits,
      amsterdamDay(r.lastVisit),
      r.spendCents,
      r.marketingConsent ? labels.yes : labels.no,
      r.marketingConsent ? amsterdamDay(r.marketingConsentAt) : null,
      ...(opts.includeVip ? [r.vip ? labels.yes : labels.no] : []),
    ]),
  }
}
