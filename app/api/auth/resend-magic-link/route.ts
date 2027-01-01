import { shouldSkipSuppressed } from '@/lib/email/suppressionStore'
import { accountLinkUrl, renderAccountLinkEmail } from '@/lib/email/accountLinkEmail'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

const supabaseProd = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_PROD_URL!,
  process.env.SUPABASE_PROD_SERVICE_ROLE_KEY!
)

const resend = new Resend(process.env.RESEND_API_KEY!)

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(3, '1 h'),
  analytics: false,
})

const SITE_URL = 'https://thetafel.nl'

function normalizeLocale(value: unknown): 'nl' | 'en' {
  return value === 'en' ? 'en' : 'nl'
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const email = (body.email || '').trim().toLowerCase()
    const locale = normalizeLocale(body.locale)

    if (!email) {
      return NextResponse.json({ error: 'Email is required.' }, { status: 400 })
    }

    const { success } = await ratelimit.limit(email)

    if (!success) {
      return NextResponse.json(
        { error: 'Too many resend attempts. Please try again in 1 hour.' },
        { status: 429, headers: { 'Retry-After': '3600' } }
      )
    }

    const { data: linkData, error: linkError } = await supabaseProd.auth.admin.generateLink({
      type: 'magiclink',
      email,
      options: {
        redirectTo: `${SITE_URL}/auth/confirm`,
      },
    })

    if (linkError || !linkData?.properties?.hashed_token) {
      return NextResponse.json({ error: 'Could not generate link.' }, { status: 500 })
    }

    const tokenHash = linkData.properties.hashed_token
    const mail = renderAccountLinkEmail('activate', locale, accountLinkUrl('activate', tokenHash, locale))

    // LAUNCH-5: never mail a hard-bounced / complained address. Same response either way (no account
    // enumeration).
    if (await shouldSkipSuppressed(email, 'resend-magic-link')) {
      console.warn('[resend-magic-link] skipped: address is on the suppression list')
      return NextResponse.json({ success: true }, { status: 200 })
    }

    await resend.emails.send({
      from: 'The Tafel <hallo@thetafel.nl>',
      replyTo: 'hello@thetafel.nl',
      to: email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    })

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    console.error('Resend magic link error:', error)
    return NextResponse.json({ error: 'Something went wrong.' }, { status: 500 })
  }
}
