import { randomUUID, randomBytes, createHash } from 'node:crypto'
import { generateBookingRef } from '@/lib/booking/bookingRef'
import { amsterdamWallClockToUtc } from '@/lib/booking/queries'
import { E2E_STUB_ACCESS_TOKEN } from '@/lib/mollie/e2eStub'
import { adminClient, TEST_RESTAURANT_ID, TEST_RESTAURANT_TABLE_ID, TEST_RESTAURANT_ZONE_ID } from './test-restaurant'

/**
 * Turns the fixture restaurant into a deposit-taking one for a spec: prepaid
 * on, per-guest amount, threshold, and a Mollie connection whose token is the
 * non-production stub token (payments never reach Mollie). Returns a restore
 * function that puts every touched column back exactly as it was.
 */
export async function enableDepositRule(opts: {
  amountCentsPerGuest: number
  threshold: number | null
}): Promise<() => Promise<void>> {
  const supabase = adminClient()
  const cols =
    'noshow_prepaid_enabled, noshow_prepaid_amount_cents, noshow_prepaid_threshold, mollie_status, mollie_access_token, mollie_refresh_token, mollie_token_expires_at, mollie_organization_id'
  const { data: before, error } = await supabase.from('restaurants').select(cols).eq('id', TEST_RESTAURANT_ID).single()
  if (error || !before) throw new Error(`[enableDepositRule] read failed: ${error?.message}`)

  const { error: upErr } = await supabase
    .from('restaurants')
    .update({
      noshow_prepaid_enabled: true,
      noshow_prepaid_amount_cents: opts.amountCentsPerGuest,
      noshow_prepaid_threshold: opts.threshold,
      mollie_status: 'verified',
      mollie_access_token: E2E_STUB_ACCESS_TOKEN,
      mollie_refresh_token: 'e2e_stub_refresh',
      mollie_token_expires_at: new Date(Date.now() + 365 * 86_400_000).toISOString(),
      mollie_organization_id: 'org_e2e_stub',
    })
    .eq('id', TEST_RESTAURANT_ID)
  if (upErr) throw new Error(`[enableDepositRule] update failed: ${upErr.message}`)

  return async () => {
    await supabase.from('restaurants').update(before).eq('id', TEST_RESTAURANT_ID)
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/**
 * Seeds a confirmed booking at `civilDate localTime` for the fixture restaurant,
 * linked BOTH ways to a paid stub deposit intent (what a real deposit booking
 * looks like after D6.2). `refundFails` → the stub refund fails.
 */
export async function seedDepositBooking(opts: {
  civilDate: string
  localTime: string
  partySize?: number
  amountCents?: number
  status?: 'confirmed' | 'attended' | 'no_show' | 'cancelled'
  refundFails?: boolean
  guestName?: string
  intentStatus?: 'paid' | 'refunded'
  /** Use `delivered+<label>@resend.dev` when a spec needs the guest email to actually be accepted by Resend. */
  guestEmail?: string
}): Promise<{ bookingId: string; bookingRef: string; intentId: string; guestId: string; guestEmail: string; token: string }> {
  const supabase = adminClient()
  const partySize = opts.partySize ?? 2
  const amount = opts.amountCents ?? 2000
  const guestEmail = opts.guestEmail ?? `e2e-${randomUUID()}@e2e.thetafel.invalid`

  const { data: guest, error: gErr } = await supabase
    .from('guests')
    .insert({ full_name: opts.guestName ?? 'E2E Deposit Test', email: guestEmail, phone: '+31600000009', marketing_consent: false })
    .select('id')
    .single()
  if (gErr || !guest) throw new Error(`[seedDepositBooking] guest: ${gErr?.message}`)

  const slotUtc = amsterdamWallClockToUtc(opts.civilDate, `${opts.localTime}:00`)
  const bookingId = randomUUID()
  const bookingRef = generateBookingRef()
  const token = randomBytes(32).toString('base64url')

  const { data: intent, error: iErr } = await supabase
    .from('payment_intents')
    .insert({
      restaurant_id: TEST_RESTAURANT_ID,
      purpose: 'deposit',
      amount_cents: amount,
      currency: 'EUR',
      status: opts.intentStatus ?? 'paid',
      provider: 'mollie',
      provider_payment_id: `tr_e2estub_${opts.refundFails ? 'fail' : 'ok'}_${randomUUID()}`,
      paid_at: new Date().toISOString(),
      ...(opts.intentStatus === 'refunded' ? { refunded_amount_cents: amount, refunded_at: new Date().toISOString() } : {}),
      metadata: { booking_id: bookingId, booking_ref: bookingRef, guestEmail, partySize },
    })
    .select('id')
    .single()
  if (iErr || !intent) throw new Error(`[seedDepositBooking] intent: ${iErr?.message}`)

  const cancelled = opts.status === 'cancelled'
  const { error: bErr } = await supabase.from('bookings').insert({
    id: bookingId,
    restaurant_id: TEST_RESTAURANT_ID,
    guest_id: guest.id,
    booking_ref: bookingRef,
    slot_time: slotUtc.toISOString(),
    party_size: partySize,
    duration_minutes: 120,
    zone_id: TEST_RESTAURANT_ZONE_ID,
    status: opts.status ?? 'confirmed',
    deposit_intent_id: intent.id,
    deposit_amount_cents: amount,
    deposit_currency: 'EUR',
    magic_link_token_hash: hashToken(token),
    ...(cancelled ? { cancelled_at: new Date().toISOString(), cancelled_by: 'restaurant' } : {}),
  })
  if (bErr) throw new Error(`[seedDepositBooking] booking: ${bErr.message}`)
  const { error: btErr } = await supabase.from('booking_tables').insert({ booking_id: bookingId, table_id: TEST_RESTAURANT_TABLE_ID })
  if (btErr) throw new Error(`[seedDepositBooking] booking_tables: ${btErr.message}`)

  await supabase.from('magic_links').insert({
    token_hash: hashToken(token),
    purpose: 'manage_booking',
    booking_id: bookingId,
    expires_at: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    locale: 'nl',
  })

  return { bookingId, bookingRef, intentId: intent.id as string, guestId: guest.id as string, guestEmail, token }
}

/** A booking slot guaranteed to be in the past by at least ~2h (Amsterdam wall clock) — for no-show / attended flows. */
export function pastSlotAmsterdam(hoursAgo = 2): { civilDate: string; localTime: string } {
  const d = new Date(Date.now() - hoursAgo * 3_600_000)
  const civilDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(d)
  const hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
  return { civilDate, localTime: hm }
}

/** Resend accepts these without delivering anywhere real. */
export function resendTestEmail(label: string): string {
  return `delivered+${label}@resend.dev`
}

/** Deletes guest rows created by seedDepositBooking (bookings are swept by wipeTestRestaurant). */
export async function deleteGuests(guestIds: string[]): Promise<void> {
  if (guestIds.length === 0) return
  await adminClient().from('guests').delete().in('id', guestIds)
}
