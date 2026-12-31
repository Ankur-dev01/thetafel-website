// lib/consumer/notifications/dispatchDepositEmails.ts
//
// Guest emails for the dashboard deposit actions (D6.3):
//   * staff cancel / retried refund succeeded → the existing cancellation
//     email with refundStatus 'refunded'. A refund notice is transactional, so
//     restaurants.notify_booking_cancelled does NOT suppress it.
//   * no-show with a kept deposit → `booking.no_show_deposit_kept`.
// Both load everything themselves from the booking id and use the guest's
// booking locale (magic_links.locale, default 'nl'). replyTo = restaurant.

import 'server-only'
import { auditLog } from '../audit'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { sendConsumerEmail } from '../email/send'
import { renderBookingNoShowDepositKept } from '../email/templates/bookingNoShowDepositKept'
import { sendBookingCancellationNotification } from './dispatchCancellation'
import type { EmailLocale } from '../email/layout'

type Ctx = {
  guestFullName: string
  guestEmail: string
  guestPhone: string | null
  restaurantId: string
  restaurantName: string
  restaurantSlug: string
  contactEmail: string | null
  bookingId: string
  bookingRef: string
  slotTime: string
  partySize: number
  locale: EmailLocale
}

async function loadContext(bookingId: string): Promise<Ctx | null> {
  const admin = await createSupabaseServerClientAdmin()
  const { data: b } = await admin
    .from('bookings')
    .select('id, restaurant_id, booking_ref, slot_time, party_size, guest_id, guest_name, guest_phone')
    .eq('id', bookingId)
    .maybeSingle()
  if (!b?.guest_id) return null

  const [{ data: guest }, { data: restaurant }, { data: link }] = await Promise.all([
    admin.from('guests').select('email').eq('id', b.guest_id).maybeSingle(),
    admin
      .from('restaurants')
      .select('display_name, legal_name, slug, contact_email')
      .eq('id', b.restaurant_id)
      .maybeSingle(),
    admin
      .from('magic_links')
      .select('locale')
      .eq('booking_id', bookingId)
      .eq('purpose', 'manage_booking')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])
  if (!guest?.email || !restaurant) return null

  return {
    guestFullName: (b.guest_name as string | null) ?? '',
    guestEmail: guest.email,
    guestPhone: (b.guest_phone as string | null) ?? null,
    restaurantId: b.restaurant_id as string,
    restaurantName: restaurant.display_name ?? restaurant.legal_name ?? 'The Tafel',
    restaurantSlug: restaurant.slug,
    contactEmail: restaurant.contact_email?.trim() || null,
    bookingId,
    bookingRef: b.booking_ref as string,
    slotTime: b.slot_time as string,
    partySize: b.party_size as number,
    locale: link?.locale === 'en' ? 'en' : 'nl',
  }
}

export async function sendDepositRefundedEmail(
  bookingId: string,
  refund: { amountCents: number; currency: string },
): Promise<void> {
  const ctx = await loadContext(bookingId)
  if (!ctx) return
  await sendBookingCancellationNotification({
    locale: ctx.locale,
    guestFullName: ctx.guestFullName,
    guestEmail: ctx.guestEmail,
    guestPhone: ctx.guestPhone,
    restaurantId: ctx.restaurantId,
    restaurantName: ctx.restaurantName,
    restaurantSlug: ctx.restaurantSlug,
    bookingId: ctx.bookingId,
    bookingRef: ctx.bookingRef,
    slotTime: ctx.slotTime,
    partySize: ctx.partySize,
    refundStatus: 'refunded',
    refundCents: refund.amountCents,
    refundCurrency: refund.currency,
    restaurantNotifyBookingCancelled: true,
    restaurantContactEmail: ctx.contactEmail,
  })
}

/**
 * The normal guest cancellation email for a booking the restaurant cancelled with no deposit involved
 * — used when the restaurant deletes its account (LAUNCH-4 U2). Same dispatcher as every other
 * cancellation; always sent (the guest must know their table is gone).
 */
export async function sendBookingCancelledByRestaurantEmail(bookingId: string): Promise<void> {
  const ctx = await loadContext(bookingId)
  if (!ctx) return
  await sendBookingCancellationNotification({
    locale: ctx.locale,
    guestFullName: ctx.guestFullName,
    guestEmail: ctx.guestEmail,
    guestPhone: ctx.guestPhone,
    restaurantId: ctx.restaurantId,
    restaurantName: ctx.restaurantName,
    restaurantSlug: ctx.restaurantSlug,
    bookingId: ctx.bookingId,
    bookingRef: ctx.bookingRef,
    slotTime: ctx.slotTime,
    partySize: ctx.partySize,
    refundStatus: 'not_applicable',
    refundCents: 0,
    refundCurrency: 'EUR',
    restaurantNotifyBookingCancelled: true,
    restaurantContactEmail: ctx.contactEmail,
  })
}

export async function sendNoShowDepositKeptEmail(
  bookingId: string,
  kept: { amountCents: number; currency: string },
): Promise<void> {
  const ctx = await loadContext(bookingId)
  if (!ctx) return

  let ok = false
  let error: string | null = null
  try {
    const rendered = renderBookingNoShowDepositKept({
      locale: ctx.locale,
      guestFullName: ctx.guestFullName,
      restaurantName: ctx.restaurantName,
      bookingRef: ctx.bookingRef,
      slotTime: ctx.slotTime,
      partySize: ctx.partySize,
      amountCents: kept.amountCents,
      currency: kept.currency,
    })
    const send = await sendConsumerEmail({
      to: ctx.guestEmail,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateKey: 'booking.no_show_deposit_kept',
      restaurantId: ctx.restaurantId,
      bookingId: ctx.bookingId,
      skipAdminBcc: true,
      ...(ctx.contactEmail ? { replyTo: ctx.contactEmail } : {}),
    })
    ok = send.ok
    error = send.ok ? null : (send.error ?? send.reason ?? 'send_failed')
  } catch (err) {
    error = err instanceof Error ? err.message : String(err)
  }

  await auditLog({
    restaurantId: ctx.restaurantId,
    eventType: 'notification.dispatched',
    eventData: { intent: 'booking_no_show_deposit_kept', locale: ctx.locale, bookingRef: ctx.bookingRef, email: { ok, error } },
    actorType: 'system',
    bookingId: ctx.bookingId,
  }).catch(() => {})
}
