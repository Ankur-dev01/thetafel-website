// lib/notifications/restaurant/dispatchGoLive.ts
//
// Sends the owner the "your restaurant is live" email (restaurant.go_live) when an admin approves a
// restaurant. Goes to the owner's LOGIN email (falling back to the restaurant contact email), in the
// owner's language (restaurant_staff.language, then profiles.locale, then nl). reply-to hello@thetafel.nl.
// Never throws.

import 'server-only'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { sendConsumerEmail } from '@/lib/consumer/email/send'
import { ownerLoginEmails } from '@/lib/auth/ownerEmail'
import { PRODUCTION_ORIGIN } from '@/lib/url/publicOrigin'
import { renderRestaurantGoLive } from './templates/goLive'

export const GO_LIVE_TEMPLATE_KEY = 'restaurant.go_live'

export type DispatchGoLiveResult =
  | { ok: true; sentTo: string }
  | { ok: false; reason: 'restaurant_not_found' | 'no_recipient' | 'send_failed'; error?: string }

type RestaurantRow = {
  id: string
  user_id: string
  slug: string
  display_name: string | null
  legal_name: string | null
  name: string | null
  contact_email: string | null
}

function formatTrialEnd(iso: string | null, locale: 'nl' | 'en'): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    timeZone: 'Europe/Amsterdam',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d)
}

export async function sendRestaurantGoLiveEmail(restaurantId: string): Promise<DispatchGoLiveResult> {
  try {
    const admin = await createSupabaseServerClientAdmin()
    const { data: r } = await admin
      .from('restaurants')
      .select('id, user_id, slug, display_name, legal_name, name, contact_email')
      .eq('id', restaurantId)
      .maybeSingle<RestaurantRow>()
    if (!r) return { ok: false, reason: 'restaurant_not_found' }

    const [{ data: profile }, { data: staff }, { data: sub }] = await Promise.all([
      admin.from('profiles').select('email, locale').eq('id', r.user_id).maybeSingle<{ email: string | null; locale: string | null }>(),
      admin
        .from('restaurant_staff')
        .select('language')
        .eq('restaurant_id', restaurantId)
        .eq('user_id', r.user_id)
        .is('deactivated_at', null)
        .maybeSingle<{ language: string | null }>(),
      admin
        .from('subscriptions')
        .select('trial_ends_at')
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle<{ trial_ends_at: string | null }>(),
    ])

    // login email: profile row, else the auth account; the restaurant contact email is the last resort
    const loginEmail = (await ownerLoginEmails(admin, [r.user_id])).get(r.user_id)?.trim() || null
    const to = loginEmail || profile?.email?.trim() || r.contact_email?.trim() || null
    if (!to) return { ok: false, reason: 'no_recipient' }

    const language = staff?.language ?? profile?.locale
    const locale: 'nl' | 'en' = language === 'en' ? 'en' : 'nl'
    const prefix = locale === 'en' ? '/en' : ''
    const name = r.display_name ?? r.legal_name ?? r.name ?? r.slug

    const rendered = renderRestaurantGoLive({
      locale,
      restaurantName: name,
      bookingUrl: `${PRODUCTION_ORIGIN}${prefix}/r/${r.slug}`,
      dashboardUrl: `${PRODUCTION_ORIGIN}${prefix}/dashboard`,
      paymentsUrl: `${PRODUCTION_ORIGIN}${prefix}/dashboard/settings/payments`,
      qrUrl: `${PRODUCTION_ORIGIN}${prefix}/dashboard/settings/qr`,
      trialEndsOn: formatTrialEnd(sub?.trial_ends_at ?? null, locale),
    })

    const send = await sendConsumerEmail({
      to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateKey: GO_LIVE_TEMPLATE_KEY,
      restaurantId,
      replyTo: 'hello@thetafel.nl',
    })
    return send.ok ? { ok: true, sentTo: to } : { ok: false, reason: 'send_failed', error: send.error ?? send.reason }
  } catch (err) {
    console.error('[restaurantNotify:go_live] unexpected error', err)
    return { ok: false, reason: 'send_failed', error: err instanceof Error ? err.message : String(err) }
  }
}
