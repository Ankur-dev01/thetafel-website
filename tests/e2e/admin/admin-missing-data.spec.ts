// FIX: the admin list must show EVERY restaurant, whatever related rows are missing.
// Bug: a pending-review restaurant that is soft-deleted (restaurants.deleted_at set) and whose owner has
// no profiles row was dropped from /admin (the list filtered deleted_at IS NULL), so "Pending review"
// showed 0. These tests seed throwaway restaurants with the MINIMUM rows and check list, count, detail
// and the approve action. Real restaurants are only read, never changed.
import { test, expect } from '../fixtures/base'
import { adminClient, wipeTestRestaurant } from '../fixtures/test-restaurant'
import { createTempRestaurant, openAdminSession, type TempRestaurant } from '../fixtures/admin-fixtures'

test.describe.configure({ mode: 'serial' })

type Session = Awaited<ReturnType<typeof openAdminSession>>
let s: Session
const db = adminClient()
const temps: TempRestaurant[] = []

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000)
  s = await openAdminSession(browser)
})
test.afterAll(async () => {
  for (const t of temps) await t.cleanup()
  if (s) await s.cleanup()
  await wipeTestRestaurant()
})

async function dbCounts() {
  const { data } = await db.from('restaurants').select('id, status, slug')
  const all = data ?? []
  return {
    total: all.length,
    pending: all.filter((r) => r.status === 'pending_review').length,
    byStatus: all.reduce<Record<string, number>>((m, r) => ({ ...m, [r.status as string]: (m[r.status as string] ?? 0) + 1 }), {}),
    slugs: all.map((r) => r.slug as string),
  }
}

test('a soft-deleted, minimal, profile-less pending restaurant is listed, counted, first, and flagged', async () => {
  test.setTimeout(180_000)
  const t = await createTempRestaurant({ status: 'pending_review', minimal: true, noProfile: true, deleted: true, city: null, name: 'E2E Minimal Temp' })
  temps.push(t)
  const page = s.page
  const counts = await dbCounts()

  await page.goto('/admin')
  const row = page.getByTestId(`admin-row-${t.slug}`)
  await expect(row).toBeVisible()
  await expect(row).toContainText('Pending review')
  await expect(page.getByTestId(`deleted-${t.slug}`)).toBeVisible()
  // missing data shows as a dash: no city, no KVK, no subscription; owner found through the auth account
  const cells = await row.locator('td').allTextContents()
  expect(cells[3].trim()).toBe('—') // city
  expect(cells[5].trim()).toBe('—') // KVK
  expect(cells[7].trim()).toBe('—') // plan
  expect(cells[2]).toContain(t.owner.email) // no profiles row: the auth email is used

  // EVERY restaurant is in the table (the database is the judge), and pending ones come first
  await expect(page.locator('[data-testid^="admin-row-"]')).toHaveCount(counts.total)
  for (const slug of counts.slugs) await expect(page.getByTestId(`admin-row-${slug}`), slug).toBeVisible()
  const statuses = await page.locator('[data-testid^="admin-row-"]').evaluateAll((els) =>
    els.map((el) => (el.querySelector('td:nth-child(2)') as HTMLElement).innerText.trim()),
  )
  const firstNonPending = statuses.findIndex((x) => x !== 'Pending review')
  expect(statuses.slice(0, counts.pending).every((x) => x === 'Pending review')).toBe(true)
  expect(firstNonPending === -1 || firstNonPending === counts.pending).toBe(true)

  // the badge and the filter count come from ALL restaurants
  await expect(page.getByTestId('pending-badge')).toContainText(`${counts.pending} pending review`)
  const option = await page.getByTestId('admin-status').locator('option[value="pending_review"]').textContent()
  expect(option).toContain(`(${counts.pending})`)
  for (const [status, n] of Object.entries(counts.byStatus)) {
    const label = await page.getByTestId('admin-status').locator(`option[value="${status}"]`).textContent()
    expect(label, status).toContain(`(${n})`)
  }

  await page.goto('/admin?status=pending_review')
  await expect(page.getByTestId(`admin-row-${t.slug}`)).toBeVisible()
  await expect(page.locator('[data-testid^="admin-row-"]')).toHaveCount(counts.pending)
})

test('the real pending-review restaurant is in the list too (read-only check)', async () => {
  const { data: real } = await db.from('restaurants').select('slug, status').eq('slug', 'draft-9e32787c825147d1').maybeSingle()
  test.skip(!real, 'that restaurant no longer exists')
  await s.page.goto('/admin?status=pending_review')
  if (real!.status === 'pending_review') {
    await expect(s.page.getByTestId('admin-row-draft-9e32787c825147d1')).toBeVisible()
  }
  await s.page.goto('/admin')
  await expect(s.page.getByTestId('admin-row-draft-9e32787c825147d1')).toBeVisible()
})

test('detail page opens for it, says it is deleted, and Approve is blocked until it is restored, then works with no related rows', async () => {
  test.setTimeout(180_000)
  const t = temps[0]
  const page = s.page
  await page.goto(`/admin/restaurants/${t.id}`)
  await expect(page.getByTestId('admin-restaurant')).toBeVisible()
  await expect(page.getByTestId('admin-restaurant-status')).toHaveAttribute('data-status', 'pending_review')
  await expect(page.getByTestId('deleted-banner')).toContainText('was deleted on')
  for (const id of ['business', 'onboarding', 'staff', 'mollie', 'subscription', 'invoices', 'bookings', 'orders', 'activity']) {
    await expect(page.getByTestId(`card-${id}`)).toBeVisible()
  }
  await expect(page.getByTestId('card-subscription')).toContainText('No subscription.')
  // FEE-1 U4: a deleted restaurant is not approved by accident: restore it first.
  await expect(page.getByTestId('action-approve')).toBeDisabled()
  await expect(page.getByTestId('action-reject')).toBeVisible()
  await page.getByTestId('action-restore').click()
  await page.getByTestId('confirm-input').fill(t.slug)
  await page.getByTestId('confirm-submit').click()
  await expect(page.getByTestId('action-message')).toContainText('Restored')
  await expect(page.getByTestId('deleted-banner')).toHaveCount(0)
  await expect(page.getByTestId('action-approve')).toBeEnabled()

  await page.getByTestId('action-approve').click()
  await page.getByTestId('confirm-submit').click()
  await expect(page.getByTestId('action-message')).toContainText('Approved. Live at /r/e2e-minimal-temp')
  await expect(page.getByTestId('admin-restaurant-status')).toHaveAttribute('data-status', 'live')
  await expect(page.getByTestId('deleted-banner')).toHaveCount(0)

  const { data: row } = await db.from('restaurants').select('status, slug, deleted_at, went_live_at').eq('id', t.id).single()
  expect(row).toMatchObject({ status: 'live', slug: 'e2e-minimal-temp', deleted_at: null })
  expect(row!.went_live_at).not.toBeNull()
  const { data: audit } = await db.from('admin_audit_logs').select('details').eq('restaurant_id', t.id).eq('action', 'admin.approve').single()
  expect(audit!.details).toMatchObject({ from: 'pending_review', new_slug: 'e2e-minimal-temp', email: 'sent' })

  // the go-live email went to the owner even though there is no profiles row (auth account used)
  const { data: emails } = await db.from('consumer_audit_logs').select('event_data').eq('restaurant_id', t.id).eq('event_type', 'email.sent')
  const goLive = (emails ?? []).map((e) => e.event_data as { templateKey: string; stub?: boolean }).filter((e) => e.templateKey === 'restaurant.go_live')
  expect(goLive).toHaveLength(1)
  expect(goLive[0].stub).toBe(true)
})

test('a minimal pending restaurant that is NOT deleted behaves the same: listed, counted, approvable', async () => {
  test.setTimeout(180_000)
  const t = await createTempRestaurant({ status: 'pending_review', minimal: true, name: 'E2E Plain Minimal Temp', city: null })
  temps.push(t)
  const page = s.page
  const counts = await dbCounts()

  await page.goto('/admin')
  await expect(page.getByTestId(`admin-row-${t.slug}`)).toBeVisible()
  await expect(page.getByTestId(`deleted-${t.slug}`)).toHaveCount(0)
  await expect(page.getByTestId('pending-badge')).toContainText(`${counts.pending} pending review`)

  await page.goto(`/admin/restaurants/${t.id}`)
  await expect(page.getByTestId('deleted-banner')).toHaveCount(0)
  await expect(page.getByTestId('action-approve')).toBeEnabled()
  const approved = await page.request.post(`/api/admin/restaurants/${t.id}/approve`, { data: {} })
  expect(approved.status()).toBe(200)
  const { data: row } = await db.from('restaurants').select('status, slug').eq('id', t.id).single()
  expect(row!.status).toBe('live')
  expect(row!.slug).toBe('e2e-plain-minimal-temp') // no city: the name alone
})
