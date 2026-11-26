import type { Metadata } from 'next'
import { PRODUCTION_ORIGIN } from '@/lib/url/publicOrigin'

/**
 * Canonical + hreflang for a public marketing page (LAUNCH-2 U3).
 *
 * Dutch lives at the root, English under /en (next-intl `localePrefix: 'as-needed'`). Each language
 * version is its own canonical, and both point at each other; x-default is the Dutch URL.
 *
 * @param path the page path WITHOUT a locale prefix: '' for the homepage, '/privacybeleid', …
 */
export function marketingAlternates(locale: string, path: string): Metadata['alternates'] {
  const nl = `${PRODUCTION_ORIGIN}${path}`
  const en = `${PRODUCTION_ORIGIN}/en${path}`
  return {
    canonical: locale === 'en' ? en : nl,
    languages: { nl, en, 'x-default': nl },
  }
}
