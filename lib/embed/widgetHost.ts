// lib/embed/widgetHost.ts
//
// Host names the website widget reports from (see app/api/v1/public/[slug]/widget).

const HOST_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/

/** Lower-cases and strips a trailing dot and any port; null when it isn't a plain host name. */
export function normalizeWidgetHost(raw: string): string | null {
  const host = raw.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '')
  return HOST_RE.test(host) ? host : null
}

/**
 * Whether a beacon from this host should count as "installed": not Tafel's own
 * site (the dashboard preview runs the widget there), not a local test machine.
 */
export function isRecordableWidgetHost(host: string): boolean {
  if (host === 'thetafel.nl' || host.endsWith('.thetafel.nl')) return false
  if (host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.test')) return false
  if (host.endsWith('.vercel.app')) return false
  return true
}
