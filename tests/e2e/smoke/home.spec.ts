import { test, expect } from '../fixtures/base'
import { callUpNav, switchToEnglish } from '../fixtures/locale'

test.describe('marketing home smoke', () => {
  test('Dutch home renders and locale toggles to English', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByText('TAFEL', { exact: true }).first()).toBeVisible()

    // Cookie banner must not be visible (consent preset in the base fixture)
    await expect(page.getByRole('dialog', { name: /cookies/i })).toHaveCount(0)

    await switchToEnglish(page)
    await expect(page).toHaveURL(/\/en(\/|$)/)
    await expect(page.getByText('TAFEL', { exact: true }).first()).toBeVisible()
  })

  test('hero: scrolling changes the app on the phone, then opens the commission section', async ({ page }) => {
    await page.goto('/')
    const scrollTo = (screens: number) =>
      page.evaluate((n) => window.scrollTo({ top: n * window.innerHeight, behavior: 'instant' }), screens)
    const commission = page.getByTestId('commission-sub')

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(commission).toBeHidden()

    await scrollTo(1.2)
    await expect(page.getByRole('heading', { name: 'Je ziet wie er komt, voor ze binnenlopen' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeHidden()

    await scrollTo(4.4)
    await expect(commission).toBeVisible()
    await expect(commission).toBeInViewport()
  })

  test('hero: letters rise under the mouse and settle again, and the headline stays readable', async ({ page }) => {
    await page.goto('/')
    const title = page.getByRole('heading', { level: 1, name: 'Je hele zaak in één hand' })
    const risen = page.locator('h1 [data-letter][style*="translate"]')
    await expect(page.locator('h1 [data-letter]')).toHaveCount(0)
    await title.hover()
    await page.mouse.move(640, 150, { steps: 5 })
    await expect(risen).not.toHaveCount(0)
    await expect(title).toBeVisible()
    await page.mouse.move(640, 700, { steps: 5 })
    await expect(risen).toHaveCount(0)
  })

  test('navbar: comes while scrolling, leaves when the page rests, and comes for the mouse and the keyboard', async ({ page }) => {
    await page.goto('/')
    const shown = page.locator('header[data-in]')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.mouse.move(640, 500)
    await expect(shown).toHaveCount(0)

    await expect(async () => {
      await page.mouse.wheel(0, 100)
      await expect(shown).toHaveCount(1, { timeout: 1000 })
    }).toPass()
    await expect(shown).toHaveCount(0)

    await page.mouse.move(640, 30, { steps: 3 })
    await expect(shown).toHaveCount(1)
    await page.mouse.move(640, 500)
    await expect(shown).toHaveCount(0)

    await page.keyboard.press('Tab')
    await expect(shown).toHaveCount(1)
    // It stays for as long as the focus is in it.
    await page.waitForTimeout(2500)
    await expect(shown).toHaveCount(1)
  })

  for (const [name, width, height] of [['phone', 390, 844], ['phone sideways', 844, 390], ['tablet', 768, 1024]] as const) {
    test(`hero fits a ${name} and the menu opens`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await expect(page.getByRole('link', { name: 'Bekijk prijzen' })).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

      await callUpNav(page)
      await page.getByRole('button', { name: 'Menu', exact: true }).click()
      await expect(page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Plan een gesprek' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('navigation', { name: 'Menu' })).toHaveCount(0)
    })
  }
})
