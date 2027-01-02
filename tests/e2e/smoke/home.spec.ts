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

  test('commission: a click on a card or button adds up the fees, and scrolling on turns into the next section', async ({ page }) => {
    await page.goto('/')
    const scrollTo = (screens: number) =>
      page.evaluate((n) => window.scrollTo({ top: n * window.innerHeight, behavior: 'instant' }), screens)
    const total = page.getByTestId('commission-total')
    const cards = page.locator('[data-card]')
    const next = page.getByRole('heading', { name: 'Alles wat je zaak nodig heeft.' })

    await scrollTo(4.4)
    await expect(total).toHaveAttribute('data-total', '8')
    await expect(cards.first().locator('img')).toBeVisible()

    await page.getByRole('button', { name: 'Maand' }).click()
    await expect(total).toHaveAttribute('data-total', '1560')
    // The visible edge of the card behind it.
    await expect(async () => {
      // Every try starts from the same card: a click that lands late would otherwise go one card too far.
      await page.getByRole('button', { name: 'Maand' }).click()
      await expect(total).toHaveAttribute('data-total', '1560', { timeout: 1500 })
      const box = (await cards.nth(3).boundingBox())!
      await page.mouse.click(box.x + box.width - 20, box.y + box.height / 2)
      await expect(total).toHaveAttribute('data-total', '18720', { timeout: 1500 })
    }).toPass()
    await page.getByRole('button', { name: 'Jaar' }).press('ArrowRight')
    await expect(total).toHaveAttribute('data-total', '0')

    // Where the scene makes way, the real section lies exactly where its picture was, and can be used.
    // The arrow key has started a smooth scroll; a jump in the middle of it can end a little further on.
    await expect(async () => {
      await page.evaluate(() => document.getElementById('products')!.scrollIntoView({ behavior: 'instant' }))
      expect(await page.evaluate(() => Math.abs(document.getElementById('products')!.getBoundingClientRect().top))).toBeLessThanOrEqual(2)
    }).toPass()
    await expect(next).toBeInViewport()
    expect(await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, 130)?.closest('#products'))).toBe(true)
  })

  test('products: six cards unfold, can be picked and used, and the last one opens into the logo', async ({ page }) => {
    await page.goto('/')
    const scrollTo = (screens: number) =>
      page.evaluate((n) => {
        const top = document.getElementById('products')!.getBoundingClientRect().top + window.scrollY
        window.scrollTo({ top: top + n * window.innerHeight, behavior: 'instant' })
      }, screens)
    const cards = page.getByTestId('products-deck').locator('article')
    const names = page.getByRole('navigation', { name: 'Wat je zaak nodig heeft' })
    await expect(cards).toHaveCount(6)

    // First they lie together under the text, well clear of the sides and the bottom of the screen.
    await scrollTo(0)
    const sub = (await page.getByText('Reserveringen, bestellingen en tafels op één plek.').last().boundingBox())!
    const { width, height } = page.viewportSize()!
    for (const card of await cards.all()) {
      const box = (await card.boundingBox())!
      expect(box.x).toBeGreaterThan(width * 0.1)
      expect(box.x + box.width).toBeLessThan(width * 0.9)
      expect(box.y).toBeGreaterThan(sub.y + sub.height + 40)
      expect(box.y + box.height).toBeLessThan(height - 40)
    }

    await scrollTo(1)
    await expect(cards.first()).toHaveAttribute('data-on', '')
    await page.getByRole('button', { name: 'Za', exact: true }).click()
    await page.getByRole('button', { name: 'Bevestig, 2 gasten' }).click()
    await expect(page.getByRole('button', { name: 'Geboekt: Za 19:00' })).toBeVisible()

    await names.getByRole('button', { name: 'Plattegrond' }).click()
    await expect(cards.nth(3)).toHaveAttribute('data-on', '')
    await page.getByRole('button', { name: 'T1, 2 stoelen' }).click()
    await expect(page.getByText('6 tafels open voor reserveringen')).toBeVisible()

    await names.getByRole('button', { name: 'Bezorging' }).click()
    await expect(cards.last().getByText('Binnenkort', { exact: true })).toBeInViewport()

    // The logo plays by itself, rests as it is drawn in the brandbook, and is gone when the card closes.
    const logo = page.locator('#products button[aria-label^="Het logo van The Tafel"]')
    const bar = logo.locator('path').nth(4)
    await scrollTo(5.8)
    await expect(logo).toBeInViewport()
    await expect(bar).toHaveAttribute('d', /^M596\.1 93\.2H51\.2/)
    await logo.click()
    await expect(bar).not.toHaveAttribute('d', /^M596\.1 93\.2H51\.2/)
    await expect(bar).toHaveAttribute('d', /^M596\.1 93\.2H51\.2/)
    await scrollTo(4)
    await expect(bar).toHaveAttribute('d', '')
  })

  test('guest list: the cards stand up and can be used, and the sheet grows into the next section', async ({ page }) => {
    await page.goto('/')
    const scrollTo = (screens: number, id = 'how-it-works') =>
      page.evaluate(([n, target]) => {
        const element = document.getElementById(target as string)!
        window.scrollTo({ top: element.offsetTop + Number(n) * window.innerHeight, behavior: 'instant' })
      }, [screens, id] as const)
    const cards = page.getByTestId('guest-cards').locator('article')
    const next = page.locator('#how-it-works')
    await expect(page.getByRole('heading', { level: 2, name: 'Je gastenlijst blijft van jou.' })).toHaveCount(1)

    await scrollTo(-1.3)
    for (const card of await cards.all()) await expect(card).toHaveAttribute('data-up', '')
    await expect(page.getByText('Laatste bezoek, vrijdag 18 december')).toBeVisible()
    await page.getByRole('button', { name: 'Toon het bezoek op zaterdag 14 juni' }).click()
    await expect(page.getByText('Een tafel voor vier')).toBeVisible()
    await page.getByRole('button', { name: 'Gastenlijst exporteren' }).click()
    await expect(page.getByTestId('guest-cards').getByRole('status')).toHaveText('Gastenlijst geëxporteerd')
    await expect(page.getByTestId('guest-cards').getByRole('status')).toHaveText('')

    // On its way the next section is the sheet of paper; once there it is an ordinary section again.
    await scrollTo(-0.4)
    await expect(next).toHaveAttribute('style', /perspective/)
    await scrollTo(0)
    await expect(next).not.toHaveAttribute('style', /perspective|opacity/)
    await expect(next.getByRole('heading', { level: 2 })).toBeInViewport()
    await scrollTo(-1.3)
    await expect(cards.last()).toHaveAttribute('data-up', '')
  })

  test('live by tonight: everything is in view on arrival, the steps play while the page stands still', async ({ page }) => {
    await page.goto('/')
    const scrollTo = (screens: number) =>
      page.evaluate((n) => {
        const element = document.getElementById('how-it-works')!
        window.scrollTo({ top: element.offsetTop + n * window.innerHeight, behavior: 'instant' })
      }, screens)
    const title = page.getByRole('heading', { level: 2, name: 'Vanavond al live.' })
    const steps = page.getByTestId('steps').getByRole('listitem')
    await expect(steps).toHaveCount(3)

    await scrollTo(0)
    await expect(title).toBeInViewport({ ratio: 1 })
    const { width, height } = page.viewportSize()!
    for (const step of await steps.all()) {
      const box = (await step.boundingBox())!
      expect(box.x).toBeGreaterThan(0)
      expect(box.x + box.width).toBeLessThan(width)
      expect(box.y + box.height).toBeLessThan(height)
    }
    // Without any scrolling the light wakes one card after the other.
    await expect(steps.first()).toHaveAttribute('data-sent', '')
    await expect(steps.nth(1)).toHaveAttribute('data-has', '')
    await expect(steps.last()).toHaveAttribute('data-in', '', { timeout: 10_000 })

    await scrollTo(1.8)
    await expect(title).toBeInViewport({ ratio: 1 })
    // Scrolling back to the guest list starts it again.
    await scrollTo(-0.7)
    await expect(steps.first()).not.toHaveAttribute('data-on', '')
  })

  test('pricing: the cards open and light up, and the walls in the last one open into the next section', async ({ page }) => {
    await page.goto('/')
    const scrollTo = (screens: number) =>
      page.evaluate((n) => {
        window.scrollTo({ top: document.getElementById('pricing')!.offsetTop + n * window.innerHeight, behavior: 'instant' })
      }, screens)
    const plans = page.locator('[data-plan]')
    const next = page.locator('[data-after-pricing]')
    const plansButton = page.getByRole('button', { name: 'Bekijk alle plannen' })
    await expect(plans).toHaveCount(4)
    await expect(plans.first()).toHaveAttribute('data-dark', '')

    // Heading, cards and button are all in view while the page stands still.
    await scrollTo(0)
    for (const plan of await plans.all()) {
      await expect(plan).not.toHaveAttribute('data-dark', '')
      await expect(plan).toBeInViewport({ ratio: 1 })
    }
    await expect(page.getByRole('heading', { level: 2, name: 'Vanaf €0.' })).toBeInViewport({ ratio: 1 })
    await expect(plansButton).toBeInViewport({ ratio: 1 })
    await plansButton.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // A card comes forward under the mouse and its letters rise, also after a bit of scrolling.
    await scrollTo(0.5)
    // Not hover(): that waits until the card stands still, and it always floats a little.
    const plus = (await page.getByRole('heading', { level: 3, name: 'Plus' }).boundingBox())!
    await page.mouse.move(plus.x + 20, plus.y + plus.height / 2, { steps: 5 })
    await expect(plans.nth(1)).toHaveAttribute('style', /z-index: 2/)
    await expect(plans.nth(1).locator('[data-letter][style*="translate"]')).not.toHaveCount(0)
    await page.mouse.move(5, 5)
    await expect(plans.nth(1)).not.toHaveAttribute('style', /z-index: 2/)

    // On its way the next section is seen between the walls; once there it is an ordinary section again.
    await scrollTo(1.9)
    await expect(next).toHaveAttribute('style', /polygon/)
    await expect(plansButton).toBeHidden()
    await scrollTo(2.2)
    await expect(next).not.toHaveAttribute('style', /polygon|opacity/)
    await expect(page.getByRole('button', { name: 'Start gratis' }).last()).toBeInViewport({ ratio: 1 })
    await expect(page.locator('header')).toHaveAttribute('data-tone', 'light')
    await scrollTo(0)
    await expect(plansButton).toBeVisible()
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

  test('last part: the cloche serves the button, and a chosen question unfolds its answer', async ({ page }) => {
    await page.goto('/')
    const scrollTo = (screens: number) =>
      page.evaluate((n) => {
        const scene = document.querySelector<HTMLElement>('[data-after-pricing]')!
        window.scrollTo({ top: scene.offsetTop + n * window.innerHeight, behavior: 'instant' })
      }, screens)
    await page.evaluate(() => window.scrollTo({ top: document.getElementById('pricing')!.offsetTop, behavior: 'instant' }))
    await scrollTo(0.1)
    const start = page.locator('#final-cta').getByRole('button', { name: 'Start gratis' })
    await expect(start).toBeInViewport({ ratio: 1 })
    await start.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // A link to the questions lands where they are all in view, with the first one open.
    await page.evaluate(() => { location.hash = '#faq' })
    await expect(page.getByRole('heading', { level: 2, name: 'Nog vragen?' })).toBeInViewport({ ratio: 1 })
    const first = page.getByRole('button', { name: 'Is starten echt gratis?' })
    const last = page.getByRole('button', { name: 'Hebben we technische kennis of een IT-partner nodig?' })
    await expect(first).toHaveAttribute('aria-expanded', 'true')
    await expect(last).toBeInViewport({ ratio: 1 })
    await last.click()
    await expect(last).toHaveAttribute('aria-expanded', 'true')
    await expect(first).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByText('Plak één regel code op je website')).toBeVisible()
    await expect(page.getByText('Starter kost €0 per maand en bevat')).toBeHidden()
  })

  test('footer: fits one view, its links work, and the newsletter asks for consent first', async ({ page }) => {
    await page.goto('/')
    const footer = page.locator('footer')
    await footer.evaluate((element: HTMLElement) => window.scrollTo({ top: element.offsetTop, behavior: 'instant' }))
    await expect(footer.getByRole('heading', { name: 'Abonneer je op Tafel' })).toBeInViewport({ ratio: 1 })
    await expect(footer.getByText('KVK: 42027611')).toBeInViewport({ ratio: 1 })
    await expect(footer.getByText('BTW: NL005440779B20')).toBeInViewport({ ratio: 1 })

    const links = { 'Inloggen': '/login', 'Privacy': '/privacybeleid', 'Voorwaarden': '/algemene-voorwaarden', 'Verwerkers': '/verwerkersovereenkomst', 'Prijzen': '/#pricing', 'hello@thetafel.nl': 'mailto:hello@thetafel.nl' }
    for (const [name, href] of Object.entries(links))
      await expect(footer.getByRole('link', { name, exact: true })).toHaveAttribute('href', href)

    await footer.getByLabel('E-mail').fill('gast@example.com')
    await footer.getByRole('button', { name: 'Ontvang updates' }).click()
    expect(await footer.getByRole('checkbox').evaluate((box: HTMLInputElement) => box.validity.valueMissing)).toBe(true)

    await footer.getByRole('button', { name: 'Plan een gesprek' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('navbar: stays in the hero and melts into a drop on the first scroll', async ({ page }) => {
    await page.goto('/')
    const shown = page.locator('header[data-in]')
    await expect(page.locator('[data-glass]')).toHaveCSS('visibility', 'visible')
    await page.mouse.move(640, 500)
    await expect(shown).toHaveCount(1)

    await page.mouse.wheel(0, 600)
    await expect(shown).toHaveCount(0)
    await expect(shown).toHaveCount(1)
    // Long enough for it to leave anywhere else on the page.
    await page.waitForTimeout(2500)
    await expect(shown).toHaveCount(1)
  })

  test('navbar: below the hero it comes while scrolling, for the mouse and for the keyboard', async ({ page }) => {
    await page.goto('/')
    const shown = page.locator('header[data-in]')
    await expect(page.locator('[data-glass]')).toHaveCSS('visibility', 'visible')
    await page.mouse.move(640, 500)
    await page.evaluate(() => window.scrollTo({ top: 5 * window.innerHeight, behavior: 'instant' }))
    await expect(shown).toHaveCount(0)

    await page.mouse.wheel(0, 300)
    await expect(shown).toHaveCount(1)
    await expect(shown).toHaveCount(0)

    await page.mouse.move(640, 30, { steps: 3 })
    await expect(shown).toHaveCount(1)
    await page.mouse.move(640, 500)
    await expect(shown).toHaveCount(0)

    await page.getByRole('link', { name: 'Prijzen', exact: true }).first().focus()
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
