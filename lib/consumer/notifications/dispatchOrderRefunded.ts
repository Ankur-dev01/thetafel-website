// lib/consumer/notifications/dispatchOrderRefunded.ts
//
// Guest email after a dashboard order refund (templateKey `order.refunded`).
// Always sent when the order has a guest with an email — a refund notice is
// transactional, so there is no notify_* toggle (unlike confirmations).
// QR orders are anonymous (no guest row) → skipped, not a failure.
// replyTo = the restaurant's contact_email.

import 'server-only'
import { auditLog } from '../audit'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { renderOrderRefunded } from '../email/templates/orderRefunded'
import { sendConsumerEmail } from '../email/send'
import { guestLanguage } from '../guestLanguage'

export type OrderRefundedDispatchResult = {
  ok: boolean
  skipped?: boolean
  emailId?: string
  error?: string
}

export async function sendOrderRefundedEmail(input: {
  orderId: string
  amountCents: number
  currency: string
}): Promise<OrderRefundedDispatchResult> {
  const admin = await createSupabaseServerClientAdmin()

  const { data: order } = await admin
    .from('orders')
    .select('id, restaurant_id, order_ref, guest_id, guest_name')
    .eq('id', input.orderId)
    .maybeSingle()
  if (!order) return { ok: false, error: 'order_not_found' }
  if (!order.guest_id) return { ok: true, skipped: true }

  const [{ data: guest }, { data: restaurant }] = await Promise.all([
    admin.from('guests').select('email').eq('id', order.guest_id).maybeSingle(),
    admin
      .from('restaurants')
      .select('display_name, legal_name, contact_email')
      .eq('id', order.restaurant_id)
      .maybeSingle(),
  ])
  if (!guest?.email || !restaurant) return { ok: true, skipped: true }

  let result: OrderRefundedDispatchResult
  try {
    const rendered = renderOrderRefunded({
      locale: await guestLanguage(admin, { orderId: order.id }),
      guestFullName: order.guest_name ?? '',
      restaurantName: restaurant.display_name ?? restaurant.legal_name ?? 'Restaurant',
      orderRef: order.order_ref,
      amountCents: input.amountCents,
      currency: input.currency,
    })
    const replyTo = restaurant.contact_email?.trim() || undefined
    const send = await sendConsumerEmail({
      to: guest.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateKey: 'order.refunded',
      restaurantId: order.restaurant_id,
      orderId: order.id,
      skipAdminBcc: true,
      ...(replyTo ? { replyTo } : {}),
    })
    result = send.ok
      ? { ok: true, emailId: send.resendId }
      : { ok: false, error: send.error ?? send.reason }
  } catch (err) {
    console.error('[dispatchOrderRefunded] failed', err)
    result = { ok: false, error: err instanceof Error ? err.message : String(err) }
  }

  await auditLog({
    restaurantId: order.restaurant_id,
    eventType: 'notification.dispatched',
    eventData: {
      intent: 'order_refunded',
      orderRef: order.order_ref,
      email: { ok: result.ok, id: result.emailId ?? null, error: result.error ?? null },
    },
    actorType: 'system',
    orderId: order.id,
  }).catch(() => {})

  return result
}
