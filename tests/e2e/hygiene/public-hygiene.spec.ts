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

// LAUNCH-2 U3: one canonical origin (www) everywhere a search engine looks.
test('robots.txt, sitemap.xml and the homepage canonical all use https://www.thetafel.nl', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toContain('Sitemap: https://www.thetafel.nl/sitemap.xml')
  expect(robots).not.toMatch(/https:\/\/thetafel\.nl/)

  const sitemap = await (await request.get('/sitemap.xml')).text()
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  expect(locs.length).toBeGreaterThan(3)
  for (const loc of locs) expect(loc, loc).toMatch(/^https:\/\/www\.thetafel\.nl(\/|$)/)
  // marketing and legal pages only: no restaurant URLs in the sitemap
  expect(locs.some((l) => /\/r\//.test(l))).toBe(false)

  const home = await (await request.get('/')).text()
  expect(home).toMatch(/<link rel="canonical" href="https:\/\/www\.thetafel\.nl"/)
  expect(home).not.toMatch(/rel="canonical" href="https:\/\/thetafel\.nl/)
})

