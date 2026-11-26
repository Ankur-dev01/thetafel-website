import 'server-only'
import { headers } from 'next/headers'

export type SiteLocale = 'nl' | 'en'

// The next-intl middleware (proxy.ts) stores the locale it resolved for the request in this request
// header — it is how next-intl's own getLocale() finds it. Routes the middleware skips (/admin) have
// no header and count as Dutch. Read directly instead of via getLocale(), because i18n.ts calls
// notFound() when no locale is set, which would break the root layout and root not-found page.
const LOCALE_HEADER = 'X-NEXT-INTL-LOCALE'

/** Locale of the current request for code outside app/[locale] (root layout, root not-found). */
export async function requestLocale(): Promise<SiteLocale> {
  return (await headers()).get(LOCALE_HEADER) === 'en' ? 'en' : 'nl'
}
