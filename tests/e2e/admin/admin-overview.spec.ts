// ADMIN-1 U2: the read-only overview (list, detail, audit log). Never shows guest email/phone;
// guests appear as a first name only; every view is audited.
import { test, expect } from '../fixtures/base'
import { adminClient, TEST_RESTAURANT_ID, TEST_RESTAURANT_SLUG, wipeTestRestaurant } from '../fixtures/test-restaurant'
import { createTempAdmin, deleteTempAdmin, loginAs, openAdminSession } from '../fixtures/admin-fixtures'
import { seedOrders, cleanupSeededOrderGuests } from '../fixtures/seed-orders'

test.describe.configure({ mode: 'serial' })

type Session = Awaited<ReturnType<typeof openAdminSession>>
let s: Session
const db = adminClient()

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000)
  s = await openAdminSession(browser)
})
test.afterAll(async () => {
  if (s) await s.cleanup()
})

async function auditRows(action: string) {
  const { data } = await db
    .from('admin_audit_logs')
    .select('action, restaurant_id, details, created_at')
    .eq('admin_user_id', s.admin.id)
    .eq('action', action)
    .order('created_at', { ascending: false })
  return data ?? []
}

test('list: restaurants with the columns, search and status filter', async () => {
  const page = s.page
  await page.goto('/admin')
  const table = page.getByTestId('admin-table')
  await expect(table).toBeVisible()
  for (const col of ['Restaurant', 'Status', 'Owner', 'City', 'Created', 'KVK', 'Mollie', 'Plan', 'Bookings 30d', 'Orders 30d']) {
    await expect(table.locator('th', { hasText: col })).toBeVisible()
  }
  const row = page.getByTestId(`admin-row-${TEST_RESTAURANT_SLUG}`)
  await expect(row).toBeVisible()
  await expect(row).toContainText('Live')

  // search by name fragment, slug, owner email
  await page.getByTestId('admin-search').fill('e2e test')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page).toHaveURL(/q=e2e\+test|q=e2e%20test/)
  await expect(page.getByTestId(`admin-row-${TEST_RESTAURANT_SLUG}`)).toBeVisible()
  await expect(page.locator('[data-testid^="admin-row-"]')).toHaveCount(
    (await db.from('restaurants').select('id').is('deleted_at', null).or('display_name.ilike.%e2e test%,legal_name.ilike.%e2e test%,name.ilike.%e2e test%,slug.ilike.%e2e test%')).data?.length ?? 1,
  )

  const ownerEmail = process.env.E2E_DASHBOARD_EMAIL!
  await page.goto(`/admin?q=${encodeURIComponent(ownerEmail)}`)
  await expect(page.getByTestId(`admin-row-${TEST_RESTAURANT_SLUG}`)).toContainText(ownerEmail)

  await page.goto('/admin?q=zzzz-nothing-matches-this')
  await expect(page.getByText('No restaurants match.')).toBeVisible()

  // status filter
  await page.goto('/admin?status=live')
  const liveRows = page.locator('[data-testid^="admin-row-"]')
  const liveCount = (await db.from('restaurants').select('id').eq('status', 'live').is('deleted_at', null)).data?.length ?? 0
  await expect(liveRows).toHaveCount(liveCount)
  for (const t of await liveRows.allTextContents()) expect(t).toContain('Live')
})

test('pending-review restaurants come first, with a count badge', async () => {
  const page = s.page
  const { data: pending } = await db.from('restaurants').select('id').eq('status', 'pending_review').is('deleted_at', null)
  await page.goto('/admin')
  if ((pending?.length ?? 0) > 0) {
    await expect(page.getByTestId('pending-badge')).toContainText(`${pending!.length} pending review`)
    const first = page.locator('[data-testid^="admin-row-"]').first()
    await expect(first).toContainText('Pending review')
  } else {
    await expect(page.getByTestId('pending-badge')).toHaveCount(0)
  }
})

test('detail page: all sections, guest first name only, never an email or phone', async () => {
  test.setTimeout(180_000)
  await wipeTestRestaurant()
  const guestName = 'Zebedeus Geheimsen'
  const guestEmail = 'zebedeus.geheimsen@e2e.thetafel.invalid'
  const guestPhone = '+31699887766'
  const seeded = await seedOrders({
    restaurantId: TEST_RESTAURANT_ID,
    orders: [{ orderType: 'takeaway', status: 'confirmed', totalCents: 1250, guestName, guestEmail, guestPhone }],
  })
  try {
    const page = s.page
    await page.goto(`/admin/restaurants/${TEST_RESTAURANT_ID}`)
    await expect(page.getByTestId('admin-restaurant-name')).toBeVisible()
    await expect(page.getByTestId('admin-restaurant-status')).toHaveAttribute('data-status', 'live')
    for (const id of ['business', 'onboarding', 'staff', 'mollie', 'subscription', 'invoices', 'bookings', 'orders', 'activity']) {
      await expect(page.getByTestId(`card-${id}`)).toBeVisible()
    }
    await expect(page.getByTestId('card-business')).toContainText(TEST_RESTAURANT_SLUG)
    await expect(page.getByTestId('card-staff')).toContainText('owner')

    // the seeded takeaway guest shows as a first name only
    const orders = page.getByTestId('card-orders')
    await expect(orders).toContainText('Zebedeus')
    const html = await page.content()
    const text = await page.locator('body').innerText()
    for (const secret of ['Geheimsen', guestEmail, guestPhone, '6998877', 'zebedeus.geheimsen']) {
      expect(html, secret).not.toContain(secret)
      expect(text, secret).not.toContain(secret)
    }
    // and no raw email or phone pattern from any guest anywhere on the page (the owner/contact emails are not guest data)
    const { data: guests } = await db.from('guests').select('email, phone').not('email', 'is', null).limit(200)
    for (const g of guests ?? []) {
      if (g.email) expect(html, 'guest email').not.toContain(g.email as string)
      if (g.phone) expect(html, 'guest phone').not.toContain(g.phone as string)
    }
  } finally {
    await wipeTestRestaurant() // orders first: they reference the guest
    await cleanupSeededOrderGuests(seeded.guestIds)
  }
})

test('unknown or malformed restaurant ids are a plain 404 (after the gate)', async () => {
  const page = s.page
  const unknown = await page.goto('/admin/restaurants/00000000-0000-4000-8000-000000000000')
  expect(unknown?.status()).toBe(404)
  const malformed = await page.goto('/admin/restaurants/not-a-uuid')
  expect(malformed?.status()).toBe(404)
})

test('every list view, search, detail view and audit view is written to admin_audit_logs', async () => {
  const page = s.page
  const before = {
    list: (await auditRows('admin.list')).length,
    view: (await auditRows('admin.view_restaurant')).length,
    audit: (await auditRows('admin.view_audit')).length,
  }
  await page.goto('/admin?q=audit-probe-term&status=live')
  await page.goto(`/admin/restaurants/${TEST_RESTAURANT_ID}`)
  await page.goto('/admin/audit')
  await expect(page.getByTestId('admin-audit')).toBeVisible()

  const list = await auditRows('admin.list')
  const view = await auditRows('admin.view_restaurant')
  const audit = await auditRows('admin.view_audit')
  expect(list.length).toBe(before.list + 1)
  expect(view.length).toBe(before.view + 1)
  expect(audit.length).toBe(before.audit + 1)
  expect(list[0].details).toMatchObject({ q: 'audit-probe-term', status: 'live' })
  expect(view[0].restaurant_id).toBe(TEST_RESTAURANT_ID)
  // nothing that looks like guest data in any audit details
  const everything = JSON.stringify([...list, ...view, ...audit].map((r) => r.details))
  // (search terms are logged on purpose, e.g. the owner email an admin typed; guest data must never appear)
  expect(everything).not.toMatch(/zebedeus|geheimsen|\+3169988/i)
})

test('/admin/audit lists who did what, when, on which restaurant', async () => {
  const page = s.page
  await page.goto('/admin/audit')
  const board = page.getByTestId('admin-audit')
  await expect(board.locator('tr[data-action="admin.view_restaurant"]').first()).toContainText(s.admin.email)
  await expect(board.locator('tr[data-action="admin.list"]').first()).toContainText(s.admin.email)
  await expect(board.locator('tr[data-action="admin.view_restaurant"]').first()).toContainText('E2E Test Restaurant')
  expect(await board.locator('tbody tr').count()).toBeLessThanOrEqual(200)
})

test('an admin who has not done the authenticator step is sent to /admin/mfa from every admin page', async ({ browser }) => {
  const other = await createTempAdmin()
  const context = await browser.newContext({ baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000' })
  const page = await context.newPage()
  try {
    await loginAs(page, other.email, other.password)
    for (const path of ['/admin', '/admin/audit', `/admin/restaurants/${TEST_RESTAURANT_ID}`]) {
      await page.goto(path)
      await expect(page, path).toHaveURL(/\/admin\/mfa$/)
    }
  } finally {
    await context.close()
    await deleteTempAdmin(other.id)
  }
})
