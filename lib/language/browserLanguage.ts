/**
 * Language on the first visit (Jan 2027): a Dutch browser gets Dutch, every other browser gets English.
 * A choice the visitor made with an NL/EN switch is kept in a cookie and always wins.
 *
 * Pure: used by proxy.ts, client components and unit tests (tests/e2e/unit/browser-language.spec.ts).
 * The language of a signed-in account is a separate thing: lib/language/accountLanguage.ts.
 */

export type SiteLanguage = 'nl' | 'en'

/** Set only when the visitor picks a language, never by detection. */
export const LANGUAGE_COOKIE = 'tafel_lang'

export function parseLanguage(raw: unknown): SiteLanguage | null {
  return raw === 'nl' || raw === 'en' ? raw : null
}

/**
 * The language for an Accept-Language header. Null when the browser names no language (search engines
 * and other bots): those stay on the page they asked for, so Google keeps indexing the Dutch pages.
 */
export function languageFromHeader(header: string | null | undefined): SiteLanguage | null {
  let best: { tag: string; q: number } | null = null
  for (const part of (header ?? '').split(',')) {
    const [rawTag, ...params] = part.trim().split(';')
    const tag = rawTag.trim().toLowerCase()
    if (!tag || tag === '*') continue
    const qParam = params.map((p) => p.trim()).find((p) => p.startsWith('q='))
    const q = qParam ? Number(qParam.slice(2)) : 1
    if (!(q > 0)) continue
    if (!best || q > best.q) best = { tag, q }
  }
  return best ? languageFromTag(best.tag) : null
}

/** 'nl', 'nl-NL', 'nl-BE' → Dutch; anything else → English. */
export function languageFromTag(tag: string): SiteLanguage {
  return /^nl(-|$)/i.test(tag) ? 'nl' : 'en'
}

/**
 * Pages that follow the browser language. Not listed on purpose:
 *  - /r/…        guest pages: the restaurant shares the link, and guests have their own switch
 *  - /dashboard  follows the account language (StaffLanguageSync); signed out it goes to /login
 *  - /auth/…     e-mail links carry their own language
 */
const DETECTED_PATH = /^\/(login(\/.*)?|onboarding(\/.*)?|verify-email|staff\/accept)?\/?$/

/** Where an unprefixed (= Dutch) page request should go instead, or null to serve it as asked. */
export function englishRedirectPath(args: {
  pathname: string
  cookie: string | null | undefined
  acceptLanguage: string | null | undefined
}): string | null {
  if (!DETECTED_PATH.test(args.pathname)) return null
  const language = parseLanguage(args.cookie) ?? languageFromHeader(args.acceptLanguage)
  if (language !== 'en') return null
  return args.pathname === '/' ? '/en' : `/en${args.pathname}`
}

/** `path` in `language`: /en/… for English, no prefix for Dutch. */
export function pathInLanguage(path: string, language: SiteLanguage): string {
  const bare = path.replace(/^\/(en|nl)(?=[/?#]|$)/, '')
  const rest = bare.startsWith('/') ? bare : `/${bare}`
  if (language === 'nl') return rest
  return rest === '/' ? '/en' : `/en${rest}`
}

/** Remember a language the visitor picked, on this browser for a year. Client only. */
export function rememberLanguage(language: SiteLanguage): void {
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=31536000; samesite=lax`
}

/** True when the visitor picked a language on this browser before. Client only. */
export function hasRememberedLanguage(): boolean {
  return document.cookie.split('; ').some((c) => c.startsWith(`${LANGUAGE_COOKIE}=`))
}
