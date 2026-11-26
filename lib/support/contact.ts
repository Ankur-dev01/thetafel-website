// lib/support/contact.ts
//
// The one place the support contact lives. Add a phone number here later and
// every surface that shows support (dashboard shell links, GET /api/dashboard/me)
// picks it up.

export const SUPPORT_EMAIL = 'hallo@thetafel.nl'

/** No support phone number exists today. */
export const SUPPORT_PHONE: string | null = null

export function supportHelpText(locale: 'nl' | 'en'): string {
  return locale === 'nl' ? 'Hulp nodig?' : 'Need help?'
}
