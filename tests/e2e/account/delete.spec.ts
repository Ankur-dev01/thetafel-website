// LAUNCH-4 U2: owner self-service account deletion, end to end, on a THROWAWAY restaurant created here
// (never OTS, never _e2e_test_restaurant, never a real restaurant). Every login is @e2e.thetafel.invalid
// so all guest/owner emails are stubbed. Needs migration 039 (FK rules) for the login deletion step.
import { randomBytes, randomUUID } from 'node:crypto'
import { test, expect } from '../fixtures/base'
import { adminClient } from '../fixtures/test-restaurant'
import { loginAs } from '../fixtures/admin-fixtures'

type Throwaway = {
  id: string
  slug: string
  name: string
  owner: { id: string; email: string; password: string }
  manager: { id: string; email: string; password: string }
  paymentId: string
  blockingOrderId: string | null
}

async function createUser(prefix: string) {
  const db = adminClient()
  const email = `e2e-${prefix}-${Date.now()}-${randomUUID().slice(0, 5)}@e2e.thetafel.invalid`
  const password = `Aa1!${randomBytes(12).toString('base64url')}`
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true })
  if (error || !data.user) throw new Error(`user create failed: ${error?.message}`)
  return { id: data.user.id, email, password }
}

async function createThrowaway(): Promise<Throwaway> {
  const db = adminClient()
  const owner = await createUser('del-owner')
  const manager = await createUser('del-manager')
  const name = `E2E Delete ${randomBytes(3).toString('hex')}`
  const slug = `e2e-delete-${randomBytes(5).toString('hex')}`

  const { data: r, error } = await db
    .from('restaurants')
    .insert({
      user_id: owner.id,
      status: 'live',
      name,
      display_name: name,
      slug,
      contact_email: owner.email,
      contact_phone: '+31600000001',
      director_name: 'E2E Director',
      current_onboarding_step: 15,
      // A restaurant with no service on 404s anyway; with reservations on, /r/<slug> redirects to /book.
      service_reservations_enabled: true,
      mollie_status: 'verified',
      mollie_access_token: 'e2e_stub_token',
      mollie_organization_id: 'org_e2estub',
    })
    .select('id')
    .single()
  if (error || !r) throw new Error(`restaurant insert failed: ${error?.message}`)
  const id = r.id as string

  const staff = await db.from('restaurant_staff').insert([
    { restaurant_id: id, user_id: owner.id, role: 'owner', display_name: 'E2E Owner', language: 'nl' },
    { restaurant_id: id, user_id: manager.id, role: 'manager', display_name: 'E2E Manager', language: 'nl' },
  ])
  if (staff.error) throw new Error(`staff insert failed: ${staff.error.message}`)

  // A trialing subscription without Mollie ids (nothing to cancel at Mollie) and a paid invoice row.
  await db.from('subscriptions').insert({
    restaurant_id: id,
    tier: 'plus',
    status: 'trialing',
    monthly_amount_cents: 4700,
    trial_ends_at: new Date(Date.now() + 30 * 86400_000).toISOString(),
  })
  const { data: pay, error: payErr } = await db
    .from('payments')
    .insert({ restaurant_id: id, kind: 'subscription_charge', status: 'paid', amount_cents: 4700, paid_at: new Date().toISOString() })
    .select('id')
    .single()
  if (payErr || !pay) throw new Error(`payment insert failed: ${payErr?.message}`)

  return { id, slug, name, owner, manager, paymentId: pay.id as string, blockingOrderId: null }
}

async function addBlockingPaidOrder(t: Throwaway) {
  const { data, error } = await adminClient()
    .from('orders')
    .insert({
      restaurant_id: t.id,
      order_type: 'takeaway',
      order_ref: `E2EDEL${randomBytes(3).toString('hex')}`,
      subtotal_cents: 1000,
      total_cents: 1000,
      magic_link_token_hash: randomBytes(16).toString('hex'),
      status: 'confirmed',
      payment_status: 'paid',
      pickup_time: new Date(Date.now() + 3600_000).toISOString(), // orders_takeaway_has_pickup
    })
    .select('id')
    .single()
  if (error || !data) throw new Error(`order insert failed: ${error?.message}`)
  t.blockingOrderId = data.id as string
}

/** Removes everything the spec created (fixture data only). */
async function cleanup(t: Throwaway) {
  const db = adminClient()
  for (const table of ['orders', 'payments', 'subscriptions', 'audit_logs', 'consumer_audit_logs', 'dashboard_audit_logs', 'staff_invites', 'restaurant_staff']) {
    await db.from(table).delete().eq('restaurant_id', t.id)
  }
  await db.from('restaurants').delete().eq('id', t.id)
  for (const u of [t.owner.id, t.manager.id]) await db.auth.admin.deleteUser(u).catch(() => {})
}

test.describe.configure({ mode: 'serial' })

test.describe('account deletion (throwaway restaurant)', () => {
  let t: Throwaway

  test.beforeAll(async () => {
    t = await createThrowaway()
  })
  test.afterAll(async () => {
    if (t) await cleanup(t)
  })

  test('the owner sees the Danger zone; a manager is refused on the page and by the API', async ({ browser }) => {
    const ownerCtx = await browser.newContext()
    const ownerPage = await ownerCtx.newPage()
    await loginAs(ownerPage, t.owner.email, t.owner.password)
    await ownerPage.goto('/dashboard/settings/account')
    await expect(ownerPage.getByTestId('account-danger-zone')).toBeVisible({ timeout: 60_000 })
    // The link points at the delete page (the URL the mobile app opens); open it directly — a click
    // can land before hydration on a slow dev server.
    await expect(ownerPage.getByTestId('account-delete-link')).toHaveAttribute('href', /\/dashboard\/settings\/account\/delete$/)
    await ownerPage.goto('/dashboard/settings/account/delete')
    await expect(ownerPage.getByRole('heading', { name: 'Account verwijderen' })).toBeVisible()
    await expect(ownerPage.getByTestId('account-delete-warning')).toContainText('Dit kan niet ongedaan worden gemaakt.')
    await ownerPage.goto('/en/dashboard/settings/account/delete')
    await expect(ownerPage.getByRole('heading', { name: 'Delete account' })).toBeVisible({ timeout: 60_000 })
    await expect(ownerPage.getByTestId('account-delete-submit')).toHaveText('Permanently delete account')
    await ownerCtx.close()

    const mgrCtx = await browser.newContext()
    const mgrPage = await mgrCtx.newPage()
    await loginAs(mgrPage, t.manager.email, t.manager.password)
    await mgrPage.goto('/dashboard/settings/account')
    await expect(mgrPage.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 60_000 })
    await expect(mgrPage.getByTestId('account-danger-zone')).toHaveCount(0)
    await mgrPage.goto('/dashboard/settings/account/delete')
    await expect(mgrPage.getByTestId('account-delete-owner-only')).toBeVisible({ timeout: 60_000 })
    await expect(mgrPage.getByTestId('account-delete-form')).toHaveCount(0)
    const res = await mgrPage.request.post('/api/dashboard/account/delete', {
      data: { confirmName: t.name, password: t.manager.password },
    })
    expect(res.status()).toBe(403)
    await mgrCtx.close()
  })

  test('blocked while a paid order is open: clear message, nothing deleted', async ({ page }) => {
    await addBlockingPaidOrder(t)
    await loginAs(page, t.owner.email, t.owner.password)
    await page.goto('/dashboard/settings/account/delete')
    await page.getByTestId('account-delete-confirm-name').fill(t.name)
    await page.getByTestId('account-delete-password').fill(t.owner.password)
    await page.getByTestId('account-delete-submit').click()
    await expect(page.getByTestId('account-delete-blocker-paid_order_open')).toBeVisible({ timeout: 60_000 })

    const { data: r } = await adminClient().from('restaurants').select('status, deleted_at').eq('id', t.id).single()
    expect(r).toEqual({ status: 'live', deleted_at: null })

    // Wrong password and wrong name are refused before anything happens.
    const wrongPw = await page.request.post('/api/dashboard/account/delete', { data: { confirmName: t.name, password: 'not-it' } })
    expect((await wrongPw.json()).code).toBe('wrong_password')
    const wrongName = await page.request.post('/api/dashboard/account/delete', { data: { confirmName: 'nope', password: t.owner.password } })
    expect((await wrongName.json()).code).toBe('name_mismatch')

    // Resolve the blocker the way an owner would (complete the order).
    await adminClient().from('orders').update({ status: 'completed' }).eq('id', t.blockingOrderId!)
  })

  test('happy path: offline + 404, logins gone, Mollie and owner data cleared, invoice kept, audited', async ({ page }) => {
    // Live: the restaurant root redirects to its booking page. After deletion it must be a 404.
    const before = await page.request.get(`/r/${t.slug}`, { maxRedirects: 0 })
    expect([307, 308]).toContain(before.status())

    await loginAs(page, t.owner.email, t.owner.password)
    await page.goto('/dashboard/settings/account/delete')
    await page.getByTestId('account-delete-confirm-name').fill(`  ${t.name.toUpperCase()} `)
    await page.getByTestId('account-delete-password').fill(t.owner.password)
    await page.getByTestId('account-delete-submit').click()

    await expect(page).toHaveURL(/\/account-deleted$/, { timeout: 90_000 })
    await expect(page.getByRole('heading', { name: 'Je account is verwijderd' })).toBeVisible()
    await expect(page.getByTestId('account-deleted-kept')).toContainText('7 jaar')

    const db = adminClient()
    const { data: r } = await db
      .from('restaurants')
      .select('status, deleted_at, user_id, mollie_status, mollie_access_token, mollie_refresh_token, mollie_organization_id, mollie_token_expires_at, director_name, contact_phone, contact_email, display_name')
      .eq('id', t.id)
      .single()
    expect(r!.status).toBe('cancelled')
    expect(r!.deleted_at).not.toBeNull()
    expect(r!.user_id).toBeNull() // owner login deleted → FK set null (migration 039)
    expect(r!.mollie_status).toBe('not_started')
    expect([r!.mollie_access_token, r!.mollie_refresh_token, r!.mollie_organization_id, r!.mollie_token_expires_at]).toEqual([null, null, null, null])
    expect([r!.director_name, r!.contact_phone]).toEqual([null, null])
    expect(r!.contact_email).toBe(t.owner.email) // kept: invoices are rendered from the restaurant row
    expect(r!.display_name).toBe(t.name)

    const after = await page.request.get(`/r/${t.slug}`, { maxRedirects: 0 })
    expect(after.status()).toBe(404)

    for (const u of [t.owner.id, t.manager.id]) {
      const { data } = await db.auth.admin.getUserById(u)
      expect(data.user, `login ${u} should be gone`).toBeNull()
    }
    const { data: staff } = await db.from('restaurant_staff').select('id').eq('restaurant_id', t.id)
    expect(staff ?? []).toHaveLength(0)

    const { data: sub } = await db.from('subscriptions').select('cancelled_at, cancellation_reason, status').eq('restaurant_id', t.id).single()
    expect(sub!.cancellation_reason).toBe('account_deleted')
    expect(sub!.cancelled_at).not.toBeNull()

    const { data: pay } = await db.from('payments').select('id').eq('id', t.paymentId)
    expect(pay ?? []).toHaveLength(1) // invoice / payment record kept

    const { data: audits } = await db.from('audit_logs').select('event_type').eq('restaurant_id', t.id)
    const types = (audits ?? []).map((a) => a.event_type)
    expect(types).toContain('account.deletion_requested')
    expect(types).toContain('account.deleted')
  })
})
