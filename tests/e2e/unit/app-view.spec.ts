// App view: website pages opened from the mobile app (lib/appView/appView.ts). No database, no dev server.
import { test, expect } from '@playwright/test'
import { APP_VIEW_SCRIPT, withAppView } from '../../../lib/appView/appView'

test('withAppView adds the parameter only when on', () => {
  expect(withAppView('/login?next=%2Fdashboard', true)).toBe('/login?next=%2Fdashboard&app=1')
  expect(withAppView('/dashboard', true)).toBe('/dashboard?app=1')
  expect(withAppView('/dashboard', false)).toBe('/dashboard')
})

test('app view survives later pages in the same tab, but not in another tab', async ({ context }) => {
  const origin = 'https://app-view.test'
  await context.route(`${origin}/**`, (route) =>
    route.fulfill({ contentType: 'text/html', body: `<body><script>${APP_VIEW_SCRIPT}</script></body>` })
  )
  const flag = (p: import('@playwright/test').Page) =>
    p.evaluate(() => document.documentElement.getAttribute('data-app-view'))

  const appTab = await context.newPage()
  await appTab.goto(`${origin}/login?next=%2Fdashboard&app=1`)
  expect(await flag(appTab)).toBe('1')
  await appTab.goto(`${origin}/dashboard`)
  expect(await flag(appTab)).toBe('1')

  const normalTab = await context.newPage()
  await normalTab.goto(`${origin}/dashboard`)
  expect(await flag(normalTab)).toBeNull()
})
