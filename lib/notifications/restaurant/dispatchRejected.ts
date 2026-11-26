// lib/notifications/restaurant/dispatchRejected.ts
//
// Emails the owner why their application was sent back to onboarding (restaurant.rejected). Owner's
// LOGIN email (fallback: contact email), owner's language, reply-to hello@thetafel.nl. Never throws.

import 'server-only'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { sendConsumerEmail } from '@/lib/consumer/email/send'
import { ownerLoginEmails } from '@/lib/auth/ownerEmail'
import { PRODUCTION_ORIGIN } from '@/lib/url/publicOrigin'
import { renderRestaurantRejected } from './templates/rejected'

export const REJECTED_TEMPLATE_KEY = 'restaurant.rejected'

export type DispatchRejectedResult =
  | { ok: true; sentTo: string }
  | { ok: false; reason: 'restaurant_not_found' | 'no_recipient' | 'send_failed'; error?: string }

export async function sendRestaurantRejectedEmail(restaurantId: string, reason: string): Promise<DispatchRejectedResult> {
  try {
    const admin = await createSupabaseServerClientAdmin()
    const { data: r } = await admin
      .from('restaurants')
      .select('id, user_id, slug, display_name, legal_name, name, contact_email')
      .eq('id', restaurantId)
      .maybeSingle<{ id: string; user_id: string; slug: string; display_name: string | null; legal_name: string | null; name: string | null; contact_email: string | null }>()
    if (!r) return { ok: false, reason: 'restaurant_not_found' }

    const [{ data: profile }, { data: staff }] = await Promise.all([
      admin.from('profiles').select('email, locale').eq('id', r.user_id).maybeSingle<{ email: string | null; locale: string | null }>(),
      admin
        .from('restaurant_staff')
        .select('language')
        .eq('restaurant_id', restaurantId)
        .eq('user_id', r.user_id)
        .is('deactivated_at', null)
        .maybeSingle<{ language: string | null }>(),
    ])

    // login email: profile row, else the auth account; the restaurant contact email is the last resort
    const loginEmail = (await ownerLoginEmails(admin, [r.user_id])).get(r.user_id)?.trim() || null
    const to = loginEmail || profile?.email?.trim() || r.contact_email?.trim() || null
    if (!to) return { ok: false, reason: 'no_recipient' }

    const locale: 'nl' | 'en' = (staff?.language ?? profile?.locale) === 'en' ? 'en' : 'nl'
    const prefix = locale === 'en' ? '/en' : ''
    const rendered = renderRestaurantRejected({
      locale,
      restaurantName: r.display_name ?? r.legal_name ?? r.name ?? r.slug,
      reason,
      continueUrl: `${PRODUCTION_ORIGIN}${prefix}/onboarding`,
    })

    const send = await sendConsumerEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateKey: REJECTED_TEMPLATE_KEY,
      restaurantId,
      replyTo: 'hello@thetafel.nl',
    })
    return send.ok ? { ok: true, sentTo: to } : { ok: false, reason: 'send_failed', error: send.error ?? send.reason }
  } catch (err) {
    console.error('[restaurantNotify:rejected] unexpected error', err)
    return { ok: false, reason: 'send_failed', error: err instanceof Error ? err.message : String(err) }
  }
}
