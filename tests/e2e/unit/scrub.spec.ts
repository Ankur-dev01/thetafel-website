// Pure checks for the error-report PII scrubber (lib/monitoring/scrub.ts).
import { test, expect } from '@playwright/test'
import { scrubEvent, scrubString } from '../../../lib/monitoring/scrub'

test.describe('scrubString', () => {
  test('emails and phone numbers are replaced', () => {
    expect(scrubString('mail jan.de-vries+x@example.nl now')).toBe('mail [email] now')
    expect(scrubString('call +31 6 12345678 please')).toBe('call [phone] please')
    expect(scrubString('call 06-12345678')).toBe('call [phone]')
    expect(scrubString('00316 1234 5678')).toBe('[phone]')
  })
  test('dates, short numbers and uuids are left alone', () => {
    expect(scrubString('2026-10-07 at 19:00, party of 4, 12,50')).toBe('2026-10-07 at 19:00, party of 4, 12,50')
    expect(scrubString('order 47da4173-9b14-4079-a9b5-4efaf0096b40')).toBe('order 47da4173-9b14-4079-a9b5-4efaf0096b40')
  })
})

test.describe('scrubEvent', () => {
  test('drops user, cookies, body and query string; filters sensitive keys at any depth', () => {
    const event = {
      message: 'failed for guest@example.nl',
      user: { id: 'u1', email: 'guest@example.nl', ip_address: '1.2.3.4' },
      request: {
        url: 'https://www.thetafel.nl/api/x',
        method: 'POST',
        cookies: { 'sb-token': 'abc' },
        query_string: 'email=guest@example.nl',
        data: { name: 'Jan', phone: '+31612345678' },
        headers: { authorization: 'Bearer secret', cookie: 'a=b', 'user-agent': 'UA' },
      },
      extra: { guest: { email: 'guest@example.nl', phone: '+31612345678', partySize: 4 }, list: ['a@b.nl', 3] },
      breadcrumbs: [{ message: 'tel 0612345678', data: { token: 'zzz', path: '/book' } }],
    }
    const s = scrubEvent(event) as typeof event & { user?: unknown }
    expect(s.user).toBeUndefined()
    expect(s.message).toBe('failed for [email]')
    expect(s.request.cookies).toBeUndefined()
    expect(s.request.query_string).toBeUndefined()
    expect(s.request.data).toBeUndefined()
    expect(s.request.headers.authorization).toBe('[Filtered]')
    expect(s.request.headers.cookie).toBe('[Filtered]')
    expect(s.request.headers['user-agent']).toBe('UA')
    expect(s.request.url).toBe('https://www.thetafel.nl/api/x')
    expect(s.extra.guest).toEqual({ email: '[Filtered]', phone: '[Filtered]', partySize: 4 })
    expect(s.extra.list).toEqual(['[email]', 3])
    expect(s.breadcrumbs[0]).toEqual({ message: 'tel [phone]', data: { token: '[Filtered]', path: '/book' } })
    expect(JSON.stringify(s)).not.toMatch(/guest@example\.nl|612345678/)
  })

  test('non-objects pass through', () => {
    expect(scrubEvent(null)).toBeNull()
    expect(scrubEvent('x')).toBe('x')
  })
})
