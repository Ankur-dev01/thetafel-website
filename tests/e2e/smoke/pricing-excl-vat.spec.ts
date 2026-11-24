// LAUNCH-2 U3 / FEE-1 U5: every price on the homepage pricing cards says it is per month. The Tafel is KOR-exempt
// and charges no VAT, so the cards say nothing about VAT (no "excl. btw" / "excl. VAT").
import { test, expect } from '../fixtures/base'
import { TIER_MONTHLY_CENTS } from '../../../lib/pricing/subscription'

const SHOT = 'C:/Users/ankur/AppData/Local/Temp/claude/b--dev-thetafel-website/ea85cf05-2b31-443a-b041-a2e751eb6ef7/scratchpad'

for (const [path, note, shot] of [
  ['/', 'per maand', 'u3-pricing-nl.png'],
  ['/en', 'per month', 'u3-pricing-en.png'],
] as const) {
  test(`homepage ${path}: starter, plus and premium prices carry "${note}" and say nothing about VAT`, async ({ page }) => {
    await page.goto(path)
    const section = page.locator('#pricing')
    await section.scrollIntoViewIfNeeded()
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
    for (const tier of ['starter', 'plus', 'premium'] as const) {
      const noteEl = page.getByTestId(`price-note-${tier}`)
      await expect(noteEl).toBeVisible({ timeout: 15_000 })
      await expect(noteEl).toHaveText(note)
    }
    await expect(section).not.toContainText(/excl\.?\s*(btw|vat)/i)
    // the prices themselves still come from the billing constants
    for (const cents of Object.values(TIER_MONTHLY_CENTS)) {
      await expect(section.getByText(`€${Math.round(cents / 100)}`, { exact: true }).first()).toBeVisible()
    }
    await page.waitForTimeout(1200) // let the reveal animation settle for the screenshot
    await section.screenshot({ path: `${SHOT}/${shot}` })
  })
}
