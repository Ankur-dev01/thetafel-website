// ADMIN-1 U3 + U4: the admin actions, on throwaway restaurants only (never a real one), plus the
// platform kill switches through the admin UI. Emails go to @e2e.thetafel.invalid and are stubbed:
// the stub records subject + text in consumer_audit_logs (event email.sent, stub: true).
import { test, expect } from '../fixtures/base'
import { adminClient, TEST_RESTAURANT_SLUG } from '../fixtures/test-restaurant'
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
  // Safety net first: whatever happened, both switches end up off.
  await db.from('platform_flags').update({ enabled: false, updated_by: null }).in('key', ['ordering_paused', 'bookings_paused'])
  for (const t of temps) await t.cleanup()
  if (s) await s.cleanup()
})

async function restaurantRow(id: string) {
  const { data } = await db.from('restaurants').select('status, slug, went_live_at, current_onboarding_step').eq('id', id).single()
  return data!
}
async function auditFor(id: string, action: string) {
  const { data } = await db
    .from('admin_audit_logs')
    .select('action, details, admin_user_id')
    .eq('restaurant_id', id)
    .eq('action', action)
    .order('created_at', { ascending: false })
  return data ?? []
}
async function stubEmails(id: string, templateKey: string) {
  const { data } = await db
    .from('consumer_audit_logs')
    .select('event_data')
    .eq('restaurant_id', id)
    .eq('event_type', 'email.sent')
    .order('created_at', { ascending: false })
  return (data ?? []).map((r) => r.event_data as { templateKey: string; stub?: boolean; subject: string; text: string; replyTo: string | null }).filter((e) => e.templateKey === templateKey)
}
async function openDetail(id: string) {
  await s.page.goto(`/admin/restaurants/${id}`)
  await expect(s.page.getByTestId('admin-restaurant')).toBeVisible()
}

test('approve: status live, readable slug, go-live email (nl), review task done, audited, public page works, old link redirects', async () => {
  test.setTimeout(180_000)
  const t = await createTempRestaurant({ status: 'pending_review', language: 'nl' })
  temps.push(t)
  const page = s.page
  await openDetail(t.id)
  await expect(page.getByTestId('admin-restaurant-status')).toHaveAttribute('data-status', 'pending_review')
  await expect(page.getByTestId('action-reject')).toBeVisible()
  await expect(page.getByTestId('action-unpublish')).toHaveCount(0)

  await page.getByTestId('action-approve').click()
  await expect(page.getByTestId('confirm-dialog')).toBeVisible()
  await page.getByTestId('confirm-submit').click()
  await expect(page.getByTestId('action-message')).toContainText('Approved. Live at /r/e2e-approve-temp-testdam')
  await expect(page.getByTestId('admin-restaurant-status')).toHaveAttribute('data-status', 'live')

  const row = await restaurantRow(t.id)
  expect(row.status).toBe('live')
  expect(row.slug).toBe('e2e-approve-temp-testdam')
  expect(row.went_live_at).not.toBeNull()
  const { data: hist } = await db.from('restaurant_slug_history').select('old_slug').eq('restaurant_id', t.id)
  expect(hist).toEqual([{ old_slug: t.slug }])
  const { data: task } = await db.from('review_tasks').select('status, approved_by').eq('restaurant_id', t.id).single()
  expect(task!.status).toBe('approved')

  const audit = await auditFor(t.id, 'admin.approve')
  expect(audit).toHaveLength(1)
  expect(audit[0].admin_user_id).toBe(s.admin.id)
  expect(audit[0].details).toMatchObject({ from: 'pending_review', old_slug: t.slug, new_slug: 'e2e-approve-temp-testdam', email: 'sent' })

  // the go-live email: owner's login email, Dutch, readable link, trial end, dashboard button
  const emails = await stubEmails(t.id, 'restaurant.go_live')
  expect(emails).toHaveLength(1)
  expect(emails[0].stub).toBe(true)
  expect(emails[0].replyTo).toBe('hello@thetafel.nl')
  expect(emails[0].subject).toBe('Je restaurant staat live op The Tafel')
  expect(emails[0].text).toContain('https://www.thetafel.nl/r/e2e-approve-temp-testdam')
  expect(emails[0].text).toContain('https://www.thetafel.nl/dashboard')
  expect(emails[0].text).toMatch(/Je gratis proefperiode loopt tot \d{1,2} \w+ \d{4}\./)
  expect(emails[0].text).toContain('Instagram')
  expect(emails[0].text).toContain('Mollie')
  expect(emails[0].text).toContain('QR')

  // live: the public page is there, the old draft link redirects to it
  const live = await page.request.get(`/r/${row.slug}/book`, { maxRedirects: 0 })
  expect(live.status()).toBe(200)
  const old = await page.request.get(`/r/${t.slug}/book`, { maxRedirects: 0 })
  expect(old.status()).toBe(308)
  expect(old.headers()['location']).toContain(`/r/${row.slug}/book`)
})

test('unpublish needs the typed slug and takes the public pages down (no email); republish brings them back', async () => {
  test.setTimeout(180_000)
  const t = temps[0]
  const page = s.page
  const slug = (await restaurantRow(t.id)).slug
  const emailsBefore = (await stubEmails(t.id, 'restaurant.go_live')).length

  await openDetail(t.id)
  await page.getByTestId('action-unpublish').click()
  await expect(page.getByTestId('confirm-submit')).toBeDisabled()
  await page.getByTestId('confirm-input').fill('wrong-slug')
  await expect(page.getByTestId('confirm-submit')).toBeDisabled()
  await page.getByTestId('confirm-input').fill(slug)
  await expect(page.getByTestId('confirm-submit')).toBeEnabled()
  await page.getByTestId('confirm-submit').click()
  await expect(page.getByTestId('action-message')).toContainText('Unpublished')
  await expect(page.getByTestId('admin-restaurant-status')).toHaveAttribute('data-status', 'suspended')

  expect((await restaurantRow(t.id)).status).toBe('suspended')
  for (const path of [`/r/${slug}/book`, `/r/${slug}/order`, `/api/v1/public/${slug}/menu`]) {
    expect((await page.request.get(path, { maxRedirects: 0 })).status(), path).toBe(404)
  }
  const audit = await auditFor(t.id, 'admin.unpublish')
  expect(audit).toHaveLength(1)
  expect(audit[0].details).toMatchObject({ from: 'live', to: 'suspended', slug })
  // no email of any kind was sent for the unpublish
  expect((await stubEmails(t.id, 'restaurant.go_live')).length).toBe(emailsBefore)
  const { data: others } = await db.from('consumer_audit_logs').select('event_data').eq('restaurant_id', t.id).eq('event_type', 'email.sent')
  expect((others ?? []).length).toBe(emailsBefore)

  // the API enforces the typed slug too
  const badSlug = await page.request.post(`/api/admin/restaurants/${t.id}/unpublish`, { data: { confirm: 'nope' } })
  expect(badSlug.status()).toBe(400)
  expect((await badSlug.json()).code).toBe('confirm_mismatch')
  const twice = await page.request.post(`/api/admin/restaurants/${t.id}/unpublish`, { data: { confirm: slug } })
  expect(twice.status()).toBe(409) // already unpublished

  await openDetail(t.id)
  await expect(page.getByTestId('action-unpublish')).toHaveCount(0)
  await page.getByTestId('action-republish').click()
  await page.getByTestId('confirm-submit').click()
  await expect(page.getByTestId('action-message')).toContainText('Republished')
  await expect(page.getByTestId('admin-restaurant-status')).toHaveAttribute('data-status', 'live')
  expect((await restaurantRow(t.id)).status).toBe('live')
  expect((await page.request.get(`/r/${slug}/book`, { maxRedirects: 0 })).status()).toBe(200)
  expect(await auditFor(t.id, 'admin.republish')).toHaveLength(1)
})

test('reject: reason is required, restaurant returns to onboarding, owner gets the reason in their language', async () => {
  test.setTimeout(180_000)
  const t = await createTempRestaurant({ status: 'pending_review', language: 'en', name: 'E2E Reject Temp' })
  temps.push(t)
  const page = s.page
  await openDetail(t.id)

  await page.getByTestId('action-reject').click()
  await expect(page.getByTestId('confirm-submit')).toBeDisabled() // empty reason
  await page.getByTestId('confirm-reason').fill('x'.repeat(501))
  await expect(page.getByTestId('confirm-submit')).toBeDisabled() // over 500
  const reason = 'Your KVK number does not match the legal name.\nPlease check step 3 <b>again</b>.'
  await page.getByTestId('confirm-reason').fill(reason)
  await expect(page.getByTestId('confirm-submit')).toBeEnabled()
  await page.getByTestId('confirm-submit').click()
  await expect(page.getByTestId('action-message')).toContainText('Sent back to onboarding')
  await expect(page.getByTestId('admin-restaurant-status')).toHaveAttribute('data-status', 'onboarding')

  const row = await restaurantRow(t.id)
  expect(row.status).toBe('onboarding')
  expect(row.current_onboarding_step).toBe(14)
  const { data: task } = await db.from('review_tasks').select('status, notes').eq('restaurant_id', t.id).single()
  expect(task).toEqual({ status: 'needs_followup', notes: reason })
  const audit = await auditFor(t.id, 'admin.reject')
  expect(audit).toHaveLength(1)
  expect(audit[0].details).toMatchObject({ reason, email: 'sent' })

  const emails = await stubEmails(t.id, 'restaurant.rejected')
  expect(emails).toHaveLength(1)
  expect(emails[0].subject).toBe('We need a few changes for your restaurant') // owner language: en
  expect(emails[0].text).toContain(reason)
  expect(emails[0].text).toContain('https://www.thetafel.nl/en/onboarding')
  expect((await restaurantRow(t.id)).slug).toBe(t.slug) // no slug change on a rejection

  // a reject API call without a reason, or from the wrong state, is refused
  const noReason = await page.request.post(`/api/admin/restaurants/${t.id}/reject`, { data: { reason: '  ' } })
  expect(noReason.status()).toBe(400)
  const wrongState = await page.request.post(`/api/admin/restaurants/${t.id}/reject`, { data: { reason: 'again' } })
  expect(wrongState.status()).toBe(409)
})

test('approve from onboarding is only possible when every step is done (step 14 and a signed contract)', async () => {
  test.setTimeout(180_000)
  const page = s.page
  const incomplete = await createTempRestaurant({ status: 'onboarding', step: 5, name: 'E2E Incomplete Temp' })
  temps.push(incomplete)
  await openDetail(incomplete.id)
  await expect(page.getByTestId('action-approve')).toBeDisabled()
  await expect(page.getByTestId('approve-blocked')).toContainText('Onboarding is not complete')
  const refused = await page.request.post(`/api/admin/restaurants/${incomplete.id}/approve`, { data: {} })
  expect(refused.status()).toBe(409)
  expect((await refused.json()).code).toBe('not_ready')
  expect((await restaurantRow(incomplete.id)).status).toBe('onboarding')

  const noContract = await createTempRestaurant({ status: 'onboarding', step: 14, name: 'E2E NoContract Temp' })
  temps.push(noContract)
  const r2 = await page.request.post(`/api/admin/restaurants/${noContract.id}/approve`, { data: {} })
  expect(r2.status()).toBe(409)
  expect((await r2.json()).detail).toContain('contract')

  const ready = await createTempRestaurant({ status: 'onboarding', step: 14, withContract: true, name: 'E2E Ready Temp', city: 'Readydam' })
  temps.push(ready)
  await openDetail(ready.id)
  await expect(page.getByTestId('action-approve')).toBeEnabled()
  await expect(page.getByTestId('action-reject')).toHaveCount(0) // reject is for restaurants in review
  const ok = await page.request.post(`/api/admin/restaurants/${ready.id}/approve`, { data: {} })
  expect(ok.status()).toBe(200)
  const row = await restaurantRow(ready.id)
  expect(row.status).toBe('live')
  expect(row.slug).toBe('e2e-ready-temp-readydam')
  expect((await auditFor(ready.id, 'admin.approve'))[0].details).toMatchObject({ from: 'onboarding' })

  // a second approve (double click, other admin) is refused
  const again = await page.request.post(`/api/admin/restaurants/${ready.id}/approve`, { data: {} })
  expect(again.status()).toBe(409)
})

test('an action on a live restaurant that is not allowed from its state is refused (and logged only when it worked)', async () => {
  const page = s.page
  const live = temps[0]
  const approveLive = await page.request.post(`/api/admin/restaurants/${live.id}/approve`, { data: {} })
  expect(approveLive.status()).toBe(409)
  const republishLive = await page.request.post(`/api/admin/restaurants/${live.id}/republish`, { data: {} })
  expect(republishLive.status()).toBe(409)
  expect((await page.request.post(`/api/admin/restaurants/${live.id}/explode`, { data: {} })).status()).toBe(404)
  expect((await page.request.post(`/api/admin/restaurants/not-a-uuid/approve`, { data: {} })).status()).toBe(404)
  expect(await auditFor(live.id, 'admin.approve')).toHaveLength(1) // only the real approval from the first test
})

test('kill switches: shown green/red at the top of /admin, typed confirmation, real effect, ends false', async () => {
  test.setTimeout(240_000)
  const page = s.page
  await db.from('platform_flags').update({ enabled: false }).in('key', ['ordering_paused', 'bookings_paused'])

  await page.goto('/admin')
  for (const key of ['ordering_paused', 'bookings_paused']) {
    await expect(page.getByTestId(`kill-${key}`)).toHaveAttribute('data-paused', 'false')
    await expect(page.getByTestId(`kill-state-${key}`)).toHaveText('Open')
  }

  // pause ordering: the button stays disabled until PAUSE is typed exactly
  await page.getByTestId('kill-toggle-ordering_paused').click()
  await expect(page.getByTestId('confirm-submit')).toBeDisabled()
  await page.getByTestId('confirm-input').fill('pause')
  await expect(page.getByTestId('confirm-submit')).toBeDisabled()
  await page.getByTestId('confirm-input').fill('PAUSE')
  await expect(page.getByTestId('confirm-submit')).toBeEnabled()
  await page.getByTestId('confirm-submit').click()
  await expect(page.getByTestId('kill-ordering_paused')).toHaveAttribute('data-paused', 'true')
  await expect(page.getByTestId('kill-state-ordering_paused')).toContainText('PAUSED')
  await expect(page.getByTestId('kill-bookings_paused')).toHaveAttribute('data-paused', 'false')

  const { data: paused } = await db.from('platform_flags').select('key, enabled, updated_by').eq('key', 'ordering_paused').single()
  expect(paused).toMatchObject({ enabled: true, updated_by: s.admin.email })
  // the real effect (the kill switch from LAUNCH-1): the takeaway page shows the paused message
  await page.goto(`/r/${TEST_RESTAURANT_SLUG}/order`)
  await expect(page.getByTestId('platform-paused-ordering')).toBeVisible()

  // resume: needs RESUME
  await page.goto('/admin')
  await page.getByTestId('kill-toggle-ordering_paused').click()
  await page.getByTestId('confirm-input').fill('PAUSE')
  await expect(page.getByTestId('confirm-submit')).toBeDisabled()
  await page.getByTestId('confirm-input').fill('RESUME')
  await page.getByTestId('confirm-submit').click()
  await expect(page.getByTestId('kill-ordering_paused')).toHaveAttribute('data-paused', 'false')

  // bookings too, through the API (typed confirmation enforced server side as well)
  const noConfirm = await page.request.post('/api/admin/kill-switch', { data: { flag: 'bookings_paused', enabled: true, confirm: 'yes' } })
  expect(noConfirm.status()).toBe(400)
  const on = await page.request.post('/api/admin/kill-switch', { data: { flag: 'bookings_paused', enabled: true, confirm: 'PAUSE' } })
  expect(on.status()).toBe(200)
  const off = await page.request.post('/api/admin/kill-switch', { data: { flag: 'bookings_paused', enabled: false, confirm: 'RESUME' } })
  expect(off.status()).toBe(200)
  expect((await page.request.post('/api/admin/kill-switch', { data: { flag: 'other', enabled: true, confirm: 'PAUSE' } })).status()).toBe(400)

  const { data: flags } = await db.from('platform_flags').select('key, enabled').in('key', ['ordering_paused', 'bookings_paused'])
  expect(Object.fromEntries((flags ?? []).map((f) => [f.key, f.enabled]))).toEqual({ ordering_paused: false, bookings_paused: false })

  const { data: audit } = await db
    .from('admin_audit_logs')
    .select('details')
    .eq('admin_user_id', s.admin.id)
    .eq('action', 'admin.kill_switch')
    .order('created_at', { ascending: true })
  expect(audit!.map((a) => a.details)).toEqual([
    { flag: 'ordering_paused', enabled: true, previous: false },
    { flag: 'ordering_paused', enabled: false, previous: true },
    { flag: 'bookings_paused', enabled: true, previous: false },
    { flag: 'bookings_paused', enabled: false, previous: true },
  ])
})
