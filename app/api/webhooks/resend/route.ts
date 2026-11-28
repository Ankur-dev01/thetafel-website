// POST /api/webhooks/resend — Resend bounce / complaint events (LAUNCH-5 U1).
//
// Signature: Svix / Standard Webhooks headers, secret from RESEND_WEBHOOK_SECRET (Vercel, Production,
// Sensitive). Missing secret → 500 signing_secret_not_configured (logged once per instance, never the
// value). Bad or missing signature → 401.
// email.bounced with bounce.type 'Permanent' (hard) and email.complained add every recipient to
// email_suppressions; soft bounces and all other event types are acknowledged with 200 and ignored.

import { NextResponse, type NextRequest } from 'next/server'
import { suppressionFromEvent, verifyResendWebhook } from '@/lib/email/resendWebhook'
import { recordSuppressions } from '@/lib/email/suppressionStore'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

let missingSecretLogged = false

export async function POST(req: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET
  if (!secret) {
    if (!missingSecretLogged) {
      console.error('[webhooks/resend] RESEND_WEBHOOK_SECRET is not set — rejecting webhooks')
      missingSecretLogged = true
    }
    return NextResponse.json({ error: 'signing_secret_not_configured' }, { status: 500 })
  }

  let rawBody: string
  try {
    rawBody = await req.text()
  } catch {
    return NextResponse.json({ error: 'cannot_read_body' }, { status: 400 })
  }

  const event = verifyResendWebhook(
    rawBody,
    {
      id: req.headers.get('svix-id') ?? req.headers.get('webhook-id'),
      timestamp: req.headers.get('svix-timestamp') ?? req.headers.get('webhook-timestamp'),
      signature: req.headers.get('svix-signature') ?? req.headers.get('webhook-signature'),
    },
    secret,
  )
  if (!event) return NextResponse.json({ error: 'invalid_signature' }, { status: 401 })

  const decision = suppressionFromEvent(event)
  if (!decision) return NextResponse.json({ ok: true, ignored: true }, { status: 200 })

  const saved = await recordSuppressions(decision)
  if (!saved.ok) {
    console.error('[webhooks/resend] suppression write failed', { code: saved.code, reason: decision.reason })
    // 500 so Resend retries the delivery.
    return NextResponse.json({ ok: false, error: 'persist_failed' }, { status: 500 })
  }
  console.log('[webhooks/resend] suppressed', { reason: decision.reason, count: decision.emails.length })
  return NextResponse.json({ ok: true, suppressed: decision.emails.length }, { status: 200 })
}
