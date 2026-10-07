// LAUNCH-2 U1: an old slug (restaurant_slug_history) keeps working.
// Pages: 308 to the same path under the current slug (locale prefix, rest of the path and
// query kept). API routes: resolved directly, no redirect. /q/{token}: unaffected.
// The fixture restaurant's own slug is never changed: a throwaway history row points the
// OLD slugs below at it, so its current slug (_e2e_test_restaurant) is the redirect target.
import { test, expect } from '../fixtures/base'
import {
  adminClient,
  TEST_RESTAURANT_ID,
  TEST_RESTAURANT_SLUG,
  TEST_RESTAURANT_TABLE_QR_TOKEN,
} from '../fixtures/test-restaurant'
import { signInAsTestOwner } from '../fixtures/dashboard-auth'

const OLD_DRAFT = 'draft-e2e0000000000a1'
const OLD_READABLE = 'e2e-old-readable-slug'
const TAKEN_BY_OTHER = 'e2e-taken-by-other'

test.describe.configure({ mode: 'serial' })

test.describe('old slug → 308 redirect', () => {
  test.beforeAll(async () => {
    const admin = adminClient()
    await admin.from('restaurant_slug_history').delete().in('old_slug', [OLD_DRAFT, OLD_READABLE])
    const { error } = await admin.from('restaurant_slug_history').insert([
      { old_slug: OLD_DRAFT, restaurant_id: TEST_RESTAURANT_ID },
      { old_slug: OLD_READABLE, restaurant_id: TEST_RESTAURANT_ID },
    ])
    if (error) throw new Error(`history seed failed: ${error.message}`)
  })
  test.afterAll(async () => {
    await adminClient().from('restaurant_slug_history').delete().in('old_slug', [OLD_DRAFT, OLD_READABLE])
  })

  const noFollow = { maxRedirects: 0 } as const

  test('the old draft- URL redirects with 308 to the current slug', async ({ request }) => {
    const res = await request.get(`/r/${OLD_DRAFT}`, noFollow)
    expect(res.status()).toBe(308)
    expect(new URL(res.headers()['location'], 'http://x').pathname).toBe(`/r/${TEST_RESTAURANT_SLUG}`)
  })

  test('/en prefix, the rest of the path and ?embed=1 are kept', async ({ request }) => {
    const res = await request.get(`/en/r/${OLD_DRAFT}/book?embed=1`, noFollow)
    expect(res.status()).toBe(308)
    const loc = new URL(res.headers()['location'], 'http://x')
    expect(loc.pathname).toBe(`/en/r/${TEST_RESTAURANT_SLUG}/book`)
    expect(loc.search).toBe('?embed=1')

    const nl = await request.get(`/r/${OLD_READABLE}/book?embed=1`, noFollow)
    expect(nl.status()).toBe(308)
    const nlLoc = new URL(nl.headers()['location'], 'http://x')
    expect(nlLoc.pathname).toBe(`/r/${TEST_RESTAURANT_SLUG}/book`)
    expect(nlLoc.search).toBe('?embed=1')
  })

  test('guest manage / order links keep their token query', async ({ request }) => {
    const res = await request.get(`/r/${OLD_DRAFT}/bookings/manage?t=abc123_-XYZ`, noFollow)
    expect(res.status()).toBe(308)
    const loc = new URL(res.headers()['location'], 'http://x')
    expect(loc.pathname).toBe(`/r/${TEST_RESTAURANT_SLUG}/bookings/manage`)
    expect(loc.search).toBe('?t=abc123_-XYZ')

    const order = await request.get(`/r/${OLD_DRAFT}/order/confirmed/sometoken`, noFollow)
    expect(order.status()).toBe(308)
    expect(new URL(order.headers()['location'], 'http://x').pathname).toBe(`/r/${TEST_RESTAURANT_SLUG}/order/confirmed/sometoken`)
  })

  test('following the redirect lands on the real booking widget page', async ({ page }) => {
    const res = await page.goto(`/r/${OLD_DRAFT}/book?embed=1`)
    expect(res?.status()).toBe(200)
    expect(new URL(page.url()).pathname).toBe(`/r/${TEST_RESTAURANT_SLUG}/book`)
    expect(new URL(page.url()).search).toBe('?embed=1')
  })

  test('an unknown slug is still a plain 404, not a redirect', async ({ request }) => {
    const res = await request.get('/r/draft-neverexisted0001/book', noFollow)
    expect(res.status()).toBe(404)
  })

  test('API routes resolve the old slug directly: no redirect, real JSON', async ({ request }) => {
    const res = await request.get(`/api/v1/public/${OLD_DRAFT}/menu`, noFollow)
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toContain('application/json')
    const gone = await request.get('/api/v1/public/draft-neverexisted0001/menu', noFollow)
    expect(gone.status()).toBe(404)
  })

  test('a printed QR /q/{token} still works', async ({ request }) => {
    const res = await request.get(`/q/${TEST_RESTAURANT_TABLE_QR_TOKEN}`, noFollow)
    expect(res.status()).toBe(302)
    const loc = new URL(res.headers()['location'], 'http://x')
    expect(loc.pathname).toBe(`/r/${TEST_RESTAURANT_SLUG}/qr/${TEST_RESTAURANT_TABLE_QR_TOKEN}`)
  })
})

test.describe('owner slug API (checks only: never changes the fixture slug)', () => {
  // "Taken" needs a slug that belongs to ANOTHER restaurant and that an owner may pick (readable,
  // not draft-). Real restaurants still have draft- slugs until the backfill, so a throwaway
  // history row owned by another restaurant stands in.
  test.beforeAll(async () => {
    const admin = adminClient()
    const { data: other } = await admin.from('restaurants').select('id').neq('id', TEST_RESTAURANT_ID).limit(1).single()
    await admin.from('restaurant_slug_history').delete().eq('old_slug', TAKEN_BY_OTHER)
    const { error } = await admin.from('restaurant_slug_history').insert({ old_slug: TAKEN_BY_OTHER, restaurant_id: other!.id })
    if (error) throw new Error(`taken seed failed: ${error.message}`)
  })
  test.afterAll(async () => {
    await adminClient().from('restaurant_slug_history').delete().eq('old_slug', TAKEN_BY_OTHER)
  })

  test('GET reports shape problems, taken and available slugs', async ({ page }) => {
    await signInAsTestOwner(page)
    const check = async (slug: string) =>
      (await page.request.get(`/api/dashboard/business/slug?slug=${encodeURIComponent(slug)}`)).json()

    expect(await check('dashboard')).toMatchObject({ ok: true, problem: 'reserved', available: null })
    expect(await check('ab')).toMatchObject({ problem: 'too_short' })
    expect(await check('Has Space')).toMatchObject({ problem: 'invalid_chars' })
    expect(await check('draft-abc')).toMatchObject({ problem: 'draft_prefix' })
    expect(await check('e2e-surely-free-slug-xyz')).toMatchObject({ problem: null, available: true })
    expect(await check(TAKEN_BY_OTHER)).toMatchObject({ problem: null, available: false })
  })

  test('POST rejects reserved and taken slugs without changing anything', async ({ page }) => {
    await signInAsTestOwner(page)
    const post = (slug: string) => page.request.post('/api/dashboard/business/slug', { data: { slug } })

    expect((await post('dashboard')).status()).toBe(400)
    expect((await post('Has Space')).status()).toBe(400)
    expect((await post(TAKEN_BY_OTHER)).status()).toBe(409)
    expect((await post(TEST_RESTAURANT_SLUG)).status()).toBe(400) // unchanged / reserved-shape

    const { data: row } = await adminClient().from('restaurants').select('slug').eq('id', TEST_RESTAURANT_ID).single()
    expect(row!.slug).toBe(TEST_RESTAURANT_SLUG)
  })

  test('Settings → Business shows the link card with live preview and validation (no save)', async ({ page }) => {
    await signInAsTestOwner(page)
    await page.goto('/dashboard/settings/business')
    const card = page.getByTestId('slug-card')
    await expect(card).toBeVisible()
    const input = page.getByTestId('slug-input')
    await expect(input).toHaveValue(TEST_RESTAURANT_SLUG)
    await expect(page.getByTestId('slug-save')).toBeDisabled()

    await input.fill('dashboard')
    await expect(page.getByTestId('slug-hint')).toContainText('gereserveerd')
    await expect(page.getByTestId('slug-save')).toBeDisabled()

    await input.fill('e2e-surely-free-slug-xyz')
    await expect(page.getByTestId('slug-preview')).toContainText('thetafel.nl/r/e2e-surely-free-slug-xyz')
    await expect(page.getByTestId('slug-hint')).toContainText('Beschikbaar')
    await expect(page.getByTestId('slug-save')).toBeEnabled()

    await input.fill(TAKEN_BY_OTHER)
    await expect(page.getByTestId('slug-hint')).toContainText('al in gebruik')
    await expect(page.getByTestId('slug-save')).toBeDisabled()

    await input.fill('e2e-surely-free-slug-xyz')
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
    await page.screenshot({
      path: 'C:/Users/ankur/AppData/Local/Temp/claude/b--dev-thetafel-website/ea85cf05-2b31-443a-b041-a2e751eb6ef7/scratchpad/u1-slug-card.png',
    })
  })
})
