// lib/dashboard/pageTitles.ts
//
// Which title and breadcrumb the dark dashboard header shows for each page
// (approved design, Dec 2026: "dashboard / settings / opening hours" in mono
// above the condensed caps page title, on the ink frame; the cream sheet
// below starts straight with the page's content).
//
// Each entry points at the same `title` message the page itself used, so the
// header and the old in-page title never disagree. Longest path wins.

export type PageTitleEntry = {
  path: string
  /** Message namespace that holds this page's `title`. */
  ns: string
  /** Path of the parent page in the breadcrumb, if any. */
  parent?: string
}

export const PAGE_TITLES: PageTitleEntry[] = [
  { path: '/dashboard', ns: 'dashboard.today' },
  { path: '/dashboard/bookings', ns: 'dashboard.bookings' },
  { path: '/dashboard/orders', ns: 'dashboard.orders' },
  { path: '/dashboard/orders/history', ns: 'dashboard.orders.history', parent: '/dashboard/orders' },
  { path: '/dashboard/tabs', ns: 'dashboard.tabs' },
  { path: '/dashboard/guests', ns: 'dashboard.guests' },
  { path: '/dashboard/menu', ns: 'dashboard.menu' },
  { path: '/dashboard/analytics', ns: 'dashboard.insights' },
  { path: '/dashboard/share', ns: 'dashboard.share' },
  { path: '/dashboard/settings', ns: 'dashboard.settings' },
  { path: '/dashboard/settings/business', ns: 'dashboard.settings.business', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/hours', ns: 'dashboard.settings.hours', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/floor', ns: 'dashboard.settings.floor', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/booking', ns: 'dashboard.settings.booking', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/ordering', ns: 'dashboard.settings.ordering', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/qr', ns: 'dashboard.settings.qr', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/branding', ns: 'dashboard.settings.branding', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/notifications', ns: 'dashboard.settings.notifications', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/payments', ns: 'dashboard.settings.payments', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/account', ns: 'dashboard.settings.account', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/account/delete', ns: 'dashboard.settings.accountDelete', parent: '/dashboard/settings/account' },
  { path: '/dashboard/settings/privacy', ns: 'dashboard.settings.privacy', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/billing', ns: 'dashboard.settings.billing', parent: '/dashboard/settings' },
  { path: '/dashboard/settings/staff', ns: 'dashboard.settings.staff', parent: '/dashboard/settings' },
]

const BY_PATH = new Map(PAGE_TITLES.map((e) => [e.path, e]))

/** The entry for a locale-less pathname: exact match, else the nearest ancestor. */
export function pageTitleFor(pathname: string): PageTitleEntry | null {
  let p = pathname.replace(/\/+$/, '') || '/'
  while (p.startsWith('/dashboard')) {
    const hit = BY_PATH.get(p)
    if (hit) return hit
    const cut = p.lastIndexOf('/')
    if (cut <= 0) break
    p = p.slice(0, cut)
  }
  return null
}

/** Entries from the top level down to this page (for the breadcrumb). */
export function pageTrail(entry: PageTitleEntry): PageTitleEntry[] {
  const trail: PageTitleEntry[] = [entry]
  let cur = entry
  while (cur.parent) {
    const parent = BY_PATH.get(cur.parent)
    if (!parent) break
    trail.unshift(parent)
    cur = parent
  }
  return trail
}
