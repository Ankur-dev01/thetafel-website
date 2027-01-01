import { after, NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { Resend } from 'resend'
import { accountLinkUrl, renderAccountLinkEmail } from '@/lib/email/accountLinkEmail'
import { shouldSkipSuppressed } from '@/lib/email/suppressionStore'
import { parseLanguage, type SiteLanguage } from '@/lib/language/browserLanguage'

/**
 * POST /api/auth/forgot-password
 *
 * Sends our own password-reset email, in the language of the page (or of the account when the caller
 * sends none, like app versions from before January 2027).
 *
 * Rate limit: 3 requests per email per hour (sliding window).
 * Body: { email: string, locale?: 'nl' | 'en' }
 * Returns: 200 ALWAYS (whether the email exists or not) — prevents email
 *          enumeration. The only non-200 response is 429 (rate limited).
 *
 * The link goes to /auth/confirm?type=recovery — the same confirm route used for
 * magic-link signup, but with the recovery flag so the routing logic sends them
 * to /onboarding/set-password instead of dashboard.
 */
const supabaseProd = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_PROD_URL!,
  process.env.SUPABASE_PROD_SERVICE_ROLE_KEY!
)

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(3, '1 h'),
  analytics: false,
  prefix: 'forgot-password',
})

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

/** Never throws: the caller has already answered. */
async function sendResetEmail(email: string, pageLanguage: SiteLanguage | null): Promise<void> {
  try {
    const { data, error } = await supabaseProd.auth.admin.generateLink({ type: 'recovery', email })
    if (error || !data?.properties?.hashed_token) {
      // Also the answer for an address without an account. Never log the link data: it holds the token.
      if (error?.code !== 'user_not_found') console.error('[forgot-password] link failed', error?.code ?? error?.status)
      return
    }
    if (await shouldSkipSuppressed(email, 'forgot-password')) {
      console.warn('[forgot-password] skipped: address is on the suppression list')
      return
    }

    let language = pageLanguage
    if (!language) {
      const { data: profile } = await supabaseProd.from('profiles').select('locale').eq('id', data.user.id).maybeSingle()
      language = profile?.locale === 'en' ? 'en' : 'nl'
    }
    const mail = renderAccountLinkEmail('reset', language, accountLinkUrl('reset', data.properties.hashed_token, language))
    const { error: sendError } = await new Resend(process.env.RESEND_API_KEY!).emails.send({
      from: 'The Tafel <hallo@thetafel.nl>',
      replyTo: 'hello@thetafel.nl',
      to: email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    })
    if (sendError) console.error('[forgot-password] send failed', sendError.name, sendError.message)
  } catch (err) {
    console.error('[forgot-password] unexpected error', err)
  }
}

export async function POST(request: NextRequest) {
  try {
    let body: { email?: unknown; locale?: unknown }
    try {
      body = await request.json()
    } catch {
      // Even on bad body, return 200 to prevent probing.
      return NextResponse.json({ success: true }, { status: 200 })
    }

    const email =
      typeof body.email === 'string'
        ? body.email.trim().toLowerCase()
        : ''

    // Bad email format → still pretend success (no enumeration via format check)
    if (!email || !isValidEmail(email)) {
      return NextResponse.json({ success: true }, { status: 200 })
    }

    // Rate limit per email
    const isDev = process.env.NODE_ENV === 'development'
    const { success, reset } = await ratelimit.limit(email)

    if (!success && !isDev) {
      const retryAfter = Math.max(
        1,
        Math.ceil((reset - Date.now()) / 1000)
      )
      return NextResponse.json(
        { error: 'Too many reset requests. Please try again later.' },
        { status: 429, headers: { 'Retry-After': retryAfter.toString() } }
      )
    }

    // After the response, so the answer takes equally long whether the address has an account or not.
    const pageLanguage = parseLanguage(body.locale)
    after(() => sendResetEmail(email, pageLanguage))

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    console.error('forgot-password route error:', error)
    // Even on unexpected error, return 200 — no enumeration signal.
    return NextResponse.json({ success: true }, { status: 200 })
  }
}
