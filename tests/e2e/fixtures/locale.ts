import { expect, type Page } from '@playwright/test'

// The locale toggle (components/layout/Nav.tsx) is a <button> labelled
// "EN"/"NL" that calls router.push — not a link — so it must be located
// by role "button", not "link".
//
// On marketing pages below the hero the navbar only shows while the page is
// scrolled, or when the mouse moves to the top of the screen, which is what callUpNav does. Pages
// without that navbar (the booking page) are left alone.

export async function callUpNav(page: Page): Promise<void> {
  if ((await page.locator('header[data-tone]').count()) === 0) return
  let x = 300
  // Repeated, because the page only listens once its script has started.
  await expect(async () => {
    await page.mouse.move((x += 10), 30)
    await expect(page.locator('header[data-in]')).toHaveCount(1, { timeout: 1500 })
    await expect(page.locator('[data-glass]')).toHaveCSS('visibility', 'visible', { timeout: 1500 })
  }).toPass()
}

export async function switchToEnglish(page: Page): Promise<void> {
  await callUpNav(page)
  await page.getByRole('button', { name: 'EN', exact: true }).first().click()
  await page.waitForURL(/\/en(\/|$)/)
}

export async function switchToDutch(page: Page): Promise<void> {
  await callUpNav(page)
  await page.getByRole('button', { name: 'NL', exact: true }).first().click()
  await page.waitForURL((url) => !url.pathname.startsWith('/en'))
}
