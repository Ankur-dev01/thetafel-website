import { test, expect } from '@playwright/test'
import { englishRedirectPath, languageFromHeader, pathInLanguage } from '../../../lib/language/browserLanguage'
import { accountLinkUrl, renderAccountLinkEmail } from '../../../lib/email/accountLinkEmail'

test.describe('browser language', () => {
  test('Dutch browsers get Dutch, every other browser English, bots nothing', () => {
    expect(languageFromHeader('nl-NL,nl;q=0.9,en-US;q=0.8')).toBe('nl')
    expect(languageFromHeader('nl-BE')).toBe('nl')
    expect(languageFromHeader('en-US,en;q=0.9,nl;q=0.8')).toBe('en')
    expect(languageFromHeader('de-DE,de;q=0.9')).toBe('en')
    expect(languageFromHeader('en;q=0.5, nl;q=0.9')).toBe('nl')
    for (const none of [null, undefined, '', '*']) expect(languageFromHeader(none)).toBeNull()
  })

  test('first visit: English only for a non-Dutch browser', () => {
    const go = (pathname: string, acceptLanguage: string | null, cookie?: string) =>
      englishRedirectPath({ pathname, acceptLanguage, cookie })
    expect(go('/', 'en-US')).toBe('/en')
    expect(go('/login', 'fr-FR')).toBe('/en/login')
    expect(go('/login/forgot-password', 'en')).toBe('/en/login/forgot-password')
    expect(go('/login', 'nl-NL')).toBeNull()
    expect(go('/login', null)).toBeNull()
  })

  test('a picked language beats the browser', () => {
    expect(englishRedirectPath({ pathname: '/', acceptLanguage: 'en-US', cookie: 'nl' })).toBeNull()
    expect(englishRedirectPath({ pathname: '/', acceptLanguage: 'nl-NL', cookie: 'en' })).toBe('/en')
    expect(englishRedirectPath({ pathname: '/', acceptLanguage: 'nl-NL', cookie: 'xx' })).toBeNull()
  })

  test('guest pages, e-mail links, the dashboard and English pages are left alone', () => {
    for (const pathname of ['/r/demo', '/r/demo/book', '/auth/confirm', '/dashboard', '/admin', '/en', '/en/login', '/loginx']) {
      expect(englishRedirectPath({ pathname, acceptLanguage: 'en-US', cookie: null })).toBeNull()
    }
  })

  test('pathInLanguage switches the prefix and keeps the rest', () => {
    expect(pathInLanguage('/dashboard/orders?order=1', 'en')).toBe('/en/dashboard/orders?order=1')
    expect(pathInLanguage('/en/dashboard', 'nl')).toBe('/dashboard')
    expect(pathInLanguage('/en/dashboard', 'en')).toBe('/en/dashboard')
    expect(pathInLanguage('/en?x=1', 'nl')).toBe('/?x=1')
    expect(pathInLanguage('/enschede', 'en')).toBe('/en/enschede')
    expect(pathInLanguage('/', 'en')).toBe('/en')
  })
})

test.describe('account link e-mails', () => {
  test('each language is complete and links to its own pages', () => {
    for (const kind of ['activate', 'reset'] as const) {
      const en = renderAccountLinkEmail(kind, 'en', accountLinkUrl(kind, 'tok', 'en'))
      const nl = renderAccountLinkEmail(kind, 'nl', accountLinkUrl(kind, 'tok', 'nl'))
      expect(en.html).toContain('<html lang="en">')
      expect(en.html).toContain('https://thetafel.nl/en/auth/confirm?token_hash=tok')
      expect(nl.html).toContain('https://thetafel.nl/auth/confirm?token_hash=tok')
      expect(`${en.subject} ${en.text}`).not.toMatch(/\b(je|jouw|wachtwoord|knop|geldig)\b/i)
      expect(nl.subject).not.toBe(en.subject)
    }
    expect(accountLinkUrl('reset', 'a+b', 'en')).toContain('token_hash=a%2Bb&type=recovery&locale=en')
  })
})
