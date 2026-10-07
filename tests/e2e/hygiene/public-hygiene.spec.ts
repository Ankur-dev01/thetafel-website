// U6 (LAUNCH-1): test restaurants are reachable for tests but never indexed;
// robots.txt keeps the dashboard and API out.
import { test, expect } from '../fixtures/base'
import { TEST_RESTAURANT_SLUG } from '../fixtures/test-restaurant'

test('test restaurant pages are noindex, nofollow', async ({ request }) => {
  for (const path of ['', '/book', '/order']) {
    const res = await request.get(`/r/${TEST_RESTAURANT_SLUG}${path}`)
    expect(res.status(), path).toBe(200)
    expect(await res.text(), path).toContain('<meta name="robots" content="noindex, nofollow"/>')
  }
})

test('robots.txt disallows dashboard, api and test restaurants', async ({ request }) => {
  const txt = await (await request.get('/robots.txt')).text()
  for (const rule of ['Disallow: /api/', 'Disallow: /dashboard', 'Disallow: /r/_*']) {
    expect(txt).toContain(rule)
  }
})

test('unknown slug is a 404 on page and API routes', async ({ request }) => {
  expect((await request.get('/r/draft-doesnotexist00/book')).status()).toBe(404)
  expect((await request.get('/api/v1/public/draft-doesnotexist00/menu')).status()).toBe(404)
})
