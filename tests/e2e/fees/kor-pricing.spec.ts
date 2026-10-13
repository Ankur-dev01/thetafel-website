// FEE-1 U5: the public pricing cards show no "excl. btw" / "excl. VAT" (KOR: The Tafel charges no VAT).
import { test, expect } from '@playwright/test'

for (const [path, label] of [['/', 'nl'], ['/en', 'en']] as const) {
  test(`homepage pricing cards (${label}) say nothing about VAT`, async ({ page }) => {
    await page.goto(path)
    const cards = page.locator('[data-testid^="price-note-"]')
    await expect(cards.first()).toBeAttached()
    expect(await cards.count()).toBeGreaterThan(0)
    for (const text of await cards.allTextContents()) {
      expect(text).toMatch(label === 'nl' ? /^per maand$/ : /^per month$/)
    }
    const section = await page.locator('main').innerText()
    expect(section).not.toMatch(/excl\.?\s*(btw|vat)/i)
  })
}
