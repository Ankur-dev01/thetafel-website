// Display helpers for /admin (English UI, Europe/Amsterdam times).

const TZ = 'Europe/Amsterdam'

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' }).format(d)
}

export function fmtEuros(cents: number | null | undefined, currency = 'EUR'): string {
  if (cents === null || cents === undefined) return '—'
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency }).format(cents / 100)
}

export const STATUS_TONE: Record<string, string> = {
  live: 'bg-[#e8f3e6] text-[#2e6b2a]',
  pending_review: 'bg-[#fdf0d5] text-[#8a5a00]',
  onboarding: 'bg-[#eee9df] text-[#5f5846]',
  suspended: 'bg-[#f8e0dd] text-[#a3261c]',
  cancelled: 'bg-[#eee9df] text-[#8c8577]',
}
