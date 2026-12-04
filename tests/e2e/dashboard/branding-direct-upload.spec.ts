import { test, expect } from '../fixtures/base'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { adminClient, TEST_RESTAURANT_ID } from '../fixtures/test-restaurant'
import { signInAsTestOwner } from '../fixtures/dashboard-auth'

// APP-12: branding logo/hero upload goes browser → Supabase Storage (signed
// URL) → finalize route, so a 4.5–5 MB image no longer dies at Vercel's
// function body limit. Test restaurant only; the logo is removed afterwards.

const VALID = join(process.cwd(), 'tests/e2e/fixtures/photos/valid.jpg')

test.describe('Branding direct upload (APP-12)', () => {
  test('logo: upload-url → PUT → finalize, then remove', async ({ page }) => {
    test.setTimeout(240_000)
    await signInAsTestOwner(page)
    try {
      const urlRes = await page.request.post('/api/dashboard/branding/upload-url', {
        data: { kind: 'logo', content_type: 'image/jpeg' },
      })
      expect(urlRes.status()).toBe(200)
      const signed = await urlRes.json()
      expect(signed.path).toMatch(new RegExp(`^${TEST_RESTAURANT_ID}/incoming/logo-[0-9a-f-]{36}\.jpg$`))

      const put = await page.request.put(signed.upload_url, {
        headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'false' },
        data: readFileSync(VALID),
      })
      expect(put.ok()).toBe(true)

      const res = await page.request.post('/api/dashboard/branding/logo', { data: { path: signed.path } })
      expect(res.status()).toBe(200)
      const body = await res.json()
      expect(body.logoUrl).toContain(`/${TEST_RESTAURANT_ID}/logo.jpg`)

      const { data: r } = await adminClient()
        .from('restaurants')
        .select('brand_logo_url')
        .eq('id', TEST_RESTAURANT_ID)
        .single()
      expect(r?.brand_logo_url).toBe(body.logoUrl)

      const { data: staged } = await adminClient().storage.from('restaurant-assets').list(`${TEST_RESTAURANT_ID}/incoming`)
      expect((staged ?? []).length).toBe(0)
    } finally {
      await page.request.delete('/api/dashboard/branding/logo')
    }
  })

  test('finalize refuses a path that was not issued for this restaurant', async ({ page }) => {
    test.setTimeout(120_000)
    await signInAsTestOwner(page)
    const res = await page.request.post('/api/dashboard/branding/logo', {
      data: { path: `00000000-0000-0000-0000-000000000000/incoming/logo-00000000-0000-0000-0000-000000000000.jpg` },
    })
    expect(res.status()).toBe(400)
    expect((await res.json()).code).toBe('bad_path')
  })
})
