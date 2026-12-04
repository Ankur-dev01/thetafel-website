import { defineRouting } from 'next-intl/routing'
import { createNavigation } from 'next-intl/navigation'

export const routing = defineRouting({
  locales: ['nl', 'en'] as const,
  defaultLocale: 'nl',
  localePrefix: 'as-needed',
})

export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing)

/** The locales the guest-facing pages accept; anything else falls back to Dutch (the default). */
export type AppLocale = (typeof routing.locales)[number]
export function toAppLocale(raw: string | undefined | null): AppLocale {
  return raw === 'en' ? 'en' : 'nl'
}
