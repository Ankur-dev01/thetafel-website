// FEE-1 U4: Approve never silently restores a deleted restaurant. Restore is its own action
// (typed slug, keeps the status, audited), and is refused for owners erased through GDPR.
import { test, expect } from '../fixtures/base'
import { adminClient } from '../fixtures/test-restaurant'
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
})

test('deleted: Approve is disabled with the reason; Restore needs the slug, keeps the status and is audited', async () => {
  test.setTimeout(180_000)
  const t = await createTempRestaurant({ status: 'pending_review', deleted: true, name: 'E2E Restore Temp' })
  temps.push(t)
  const page = s.page
  await page.goto(`/admin/restaurants/${t.id}`)

  await expect(page.getByTestId('action-approve')).toBeDisabled()
  await expect(page.getByTestId('approve-deleted-note')).toContainText('This restaurant was deleted on')
  await expect(page.getByTestId('approve-deleted-note')).toContainText('Restore it first.')

  // the server refuses too, whatever the UI says
  const approve = await page.request.post(`/api/admin/restaurants/${t.id}/approve`, { data: {} })
  expect(approve.status()).toBe(409)
  expect((await approve.json()).code).toBe('deleted')

  await page.getByTestId('action-restore').click()
  await page.getByTestId('confirm-input').fill('wrong-slug')
  await expect(page.getByTestId('confirm-submit')).toBeDisabled()
  await page.getByTestId('confirm-input').fill(t.slug)
  await page.getByTestId('confirm-submit').click()
  await expect(page.getByTestId('action-message')).toContainText('Restored')

  const { data: row } = await db.from('restaurants').select('status, deleted_at').eq('id', t.id).single()
  expect(row).toMatchObject({ status: 'pending_review', deleted_at: null })
  const { data: audit } = await db.from('admin_audit_logs').select('details').eq('restaurant_id', t.id).eq('action', 'admin.restore')
  expect(audit).toHaveLength(1)
  expect(audit![0].details).toMatchObject({ slug: t.slug, status: 'pending_review' })
  await expect(page.getByTestId('action-approve')).toBeEnabled()
})

test('GDPR-erased owner: no Restore, the message is shown, the API refuses and nothing changes', async () => {
  test.setTimeout(180_000)
  const t = await createTempRestaurant({ status: 'pending_review', deleted: true, name: 'E2E Gdpr Temp' })
  temps.push(t)
  // the privacy flow leaves anonymised addresses behind (anonymise_guest): simulate that on the contact email
  await db.from('restaurants').update({ contact_email: `deleted-${t.id}@deleted.thetafel.nl` }).eq('id', t.id)

  const page = s.page
  await page.goto(`/admin/restaurants/${t.id}`)
  await expect(page.getByTestId('deleted-banner')).toContainText("Deleted at the owner's request (GDPR). Cannot be restored.")
  await expect(page.getByTestId('approve-deleted-note')).toContainText('Cannot be restored.')
  await expect(page.getByTestId('action-restore')).toHaveCount(0)
  await expect(page.getByTestId('action-approve')).toBeDisabled()

  const res = await page.request.post(`/api/admin/restaurants/${t.id}/restore`, { data: { confirm: t.slug } })
  expect(res.status()).toBe(409)
  expect((await res.json()).code).toBe('gdpr_erased')
  const { data: row } = await db.from('restaurants').select('deleted_at').eq('id', t.id).single()
  expect(row!.deleted_at).not.toBeNull()
  const { data: audit } = await db.from('admin_audit_logs').select('id').eq('restaurant_id', t.id).eq('action', 'admin.restore')
  expect(audit ?? []).toHaveLength(0)
})

test('a restaurant that is not deleted: no Restore button, restore API says invalid_state', async () => {
  test.setTimeout(180_000)
  const t = await createTempRestaurant({ status: 'pending_review', name: 'E2E NotDeleted Temp' })
  temps.push(t)
  await s.page.goto(`/admin/restaurants/${t.id}`)
  await expect(s.page.getByTestId('action-restore')).toHaveCount(0)
  const res = await s.page.request.post(`/api/admin/restaurants/${t.id}/restore`, { data: { confirm: t.slug } })
  expect(res.status()).toBe(409)
})
