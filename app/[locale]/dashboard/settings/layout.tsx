import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { canViewPath } from '@/lib/dashboard/permissions'
import { SETTINGS_LINKS } from '@/lib/dashboard/settingsLinks'
import SettingsFrame from '@/components/dashboard/settings/SettingsFrame'

/**
 * Settings layout: on wide screens every settings sub-page gets a sticky
 * settings menu + help card beside it (SettingsFrame). The context lookup is
 * shared with the page through React cache(), so this adds no extra queries.
 */
export default async function SettingsLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'
  const context = await resolveDashboardContext(locale)
  const links = SETTINGS_LINKS.filter((l) => canViewPath(context.staff.role, l.path))

  return (
    <SettingsFrame locale={locale} links={links}>
      {children}
    </SettingsFrame>
  )
}
