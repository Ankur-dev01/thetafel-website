import { expect, type Page } from '@playwright/test'

/** Shared wizard helpers (copied from booking/happy-path.spec.ts) for the deposit specs. */

export function daysFromNowInAmsterdam(days: number): { year: number; month: number; day: number } {
  const todayLocal = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const [y, m, d] = todayLocal.split('-').map(Number)
  let future = new Date(Date.UTC(y, m - 1, d + days))
  while (future.getUTCDay() === 0) {
    future = new Date(Date.UTC(future.getUTCFullYear(), future.getUTCMonth(), future.getUTCDate() + 1))
  }
  return { year: future.getUTCFullYear(), month: future.getUTCMonth() + 1, day: future.getUTCDate() }
}

export function civilDateString(d: { year: number; month: number; day: number }): string {
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`
}

export async function selectDateAndPartyNl(page: Page, partySize: number): Promise<void> {
  const target = daysFromNowInAmsterdam(3)
  const targetMonthLabel = new Intl.DateTimeFormat('nl', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
  }).format(new Date(Date.UTC(target.year, target.month - 1, 1)))

  for (let i = 0; i < 12; i++) {
    const visible = await page.getByText(targetMonthLabel, { exact: true }).isVisible().catch(() => false)
    if (visible) break
    await page.getByRole('button', { name: 'Volgende maand' }).click()
  }
  const dateSection = page.getByRole('heading', { name: 'Kies een datum' }).locator('..')
  const partySection = page.getByRole('heading', { name: 'Met hoeveel mensen?' }).locator('..')
  await dateSection.getByRole('button', { name: String(target.day), exact: true }).click()
  await partySection.getByRole('button', { name: String(partySize), exact: true }).click()
}

export async function selectSlot1900(page: Page): Promise<void> {
  const slot = page.getByRole('button', { name: /^19:00/ })
  await expect(slot).toBeVisible()
  await slot.click()
}

/** Walks the wizard (nl) up to the review step. */
export async function walkToReviewNl(
  page: Page,
  opts: { partySize: number; email: string; name?: string },
): Promise<void> {
  await page.goto('/r/_e2e_test_restaurant/book')
  await expect(page.getByRole('heading', { name: 'Reserveer een tafel' })).toBeVisible()
  await selectDateAndPartyNl(page, opts.partySize)
  await page.getByRole('button', { name: 'Doorgaan' }).click()
  await selectSlot1900(page)
  await page.getByRole('button', { name: 'Doorgaan' }).click()
  await page.getByRole('textbox', { name: 'Naam' }).fill(opts.name ?? 'E2E Deposit Test')
  await page.getByRole('textbox', { name: 'E-mailadres' }).fill(opts.email)
  await page.getByRole('textbox', { name: 'Telefoonnummer' }).fill('+31 6 12345678')
  await page.getByRole('button', { name: 'Doorgaan' }).click()
}
