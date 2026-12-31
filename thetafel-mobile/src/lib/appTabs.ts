// Which top-level tabs (and therefore which routes) a signed-in user can open.
//
// This is the app's route guard: `AppTabs` only registers a `NativeTabs`
// trigger for the keys returned here, and expo-router cannot navigate to a
// route whose tab is not registered — `router.push('/tables/…')` from a role
// without the `tables` tab silently does nothing (APP-11 bug 1).
//
// Anything that links across tabs must ask `canOpenAppTab` first, so the
// button and the guard can never disagree. The server derives `me.tabs` from
// the same permission map as the API (`tables` ⇔ `tab.read`: owner, manager,
// service — never kitchen).

import type { MeResponse, MeTab } from '@/api/me';

export const FULL_TAB_ORDER: readonly MeTab[] = [
  'today',
  'bookings',
  'orders',
  'tables',
  'menu',
  'settings',
];

/** Tabs to render. While /me is still loading we show the full set (safer
 *  than hiding navigation that will appear a moment later). */
export function visibleAppTabs(me: Pick<MeResponse, 'tabs'> | null | undefined): readonly MeTab[] {
  return me?.tabs ?? FULL_TAB_ORDER;
}

/** True iff the route guard lets this user open `tab` (and the screens under it). */
export function canOpenAppTab(
  me: Pick<MeResponse, 'tabs'> | null | undefined,
  tab: MeTab,
): boolean {
  return visibleAppTabs(me).includes(tab);
}

/** Where "home" is for this user: Today when allowed, else their first tab
 *  (APP-12: the crash screen sent kitchen to /today, which they can't open). */
export function homeAppTab(me: Pick<MeResponse, 'tabs'> | null | undefined): MeTab {
  const tabs = visibleAppTabs(me);
  return tabs.includes('today') ? 'today' : (tabs[0] ?? 'today');
}

/** The settings pages an alert can point at that also exist in the app. */
const SETTINGS_SECTIONS = ['payments', 'notifications', 'booking', 'floor', 'hours', 'ordering', 'qr'];

/** The app screen for an alert's website href: its settings page when the app
 *  has one, otherwise the tab. */
export function appPathForHref(href: string): string {
  const section = /\/settings\/([a-z]+)/.exec(href)?.[1];
  if (section && SETTINGS_SECTIONS.includes(section)) return `/settings/${section}`;
  return `/${appTabForHref(href)}`;
}

/** Maps a website dashboard href (`/nl/dashboard/orders`, `/dashboard/tabs/…`)
 *  to the app tab that shows it. Unknown paths go to Today. */
export function appTabForHref(href: string): MeTab {
  const bare = href
    .replace(/^\/(nl|en)(?=\/|$)/, '')
    .replace(/^\/dashboard(?=\/|$)/, '')
    .replace(/^\/*/, '/');
  if (bare.startsWith('/bookings')) return 'bookings';
  if (bare.startsWith('/orders')) return 'orders';
  if (bare.startsWith('/tabs') || bare.startsWith('/tables') || bare.startsWith('/floor')) return 'tables';
  if (bare.startsWith('/menu')) return 'menu';
  if (bare.startsWith('/settings')) return 'settings';
  return 'today';
}
