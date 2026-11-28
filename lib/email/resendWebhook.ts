import { Resend } from 'resend'

/**
 * Resend webhook helpers (LAUNCH-5 U1). Pure apart from signature verification — unit-tested in
 * tests/e2e/unit/resend-webhook.spec.ts.
 *
 * Resend signs webhooks the Svix / Standard Webhooks way: headers svix-id, svix-timestamp and
 * svix-signature ("v1,<base64 HMAC-SHA256 of `${id}.${timestamp}.${body}`>"), secret "whsec_<base64>".
 * Verification is delegated to the Resend SDK (which wraps the standardwebhooks library); it also
 * rejects stale timestamps (replay protection).
 */

export type SuppressionReason = 'hard_bounce' | 'complaint'

export type ResendWebhookHeaders = { id: string | null; timestamp: string | null; signature: string | null }

type MinimalEvent = {
  type?: string
  data?: {
    email_id?: string
    to?: string[] | string
    bounce?: { type?: string; subType?: string; message?: string }
  }
}

/** Returns the parsed event when the signature is valid, otherwise null. Never throws. */
export function verifyResendWebhook(rawBody: string, headers: ResendWebhookHeaders, secret: string): MinimalEvent | null {
  if (!headers.id || !headers.timestamp || !headers.signature || !secret) return null
  try {
    // The API key is never used for verification; a placeholder satisfies the constructor.
    const resend = new Resend(process.env.RESEND_API_KEY || 're_webhook_verify_only')
    return resend.webhooks.verify({
      payload: rawBody,
      headers: { id: headers.id, timestamp: headers.timestamp, signature: headers.signature },
      webhookSecret: secret,
    }) as MinimalEvent
  } catch {
    return null
  }
}

/** Resend reports bounce.type 'Permanent' for a hard bounce; 'Transient' / 'Undetermined' are soft. */
export function isHardBounce(bounce: { type?: string } | undefined): boolean {
  return (bounce?.type ?? '').toLowerCase() === 'permanent'
}

export type SuppressionDecision = { reason: SuppressionReason; emails: string[]; resendEmailId: string | null }

/**
 * What a verified event means for the suppression list: a hard bounce or a complaint suppresses every
 * recipient; soft bounces and every other event type do nothing (null).
 */
export function suppressionFromEvent(event: MinimalEvent): SuppressionDecision | null {
  let reason: SuppressionReason | null = null
  if (event.type === 'email.complained') reason = 'complaint'
  else if (event.type === 'email.bounced' && isHardBounce(event.data?.bounce)) reason = 'hard_bounce'
  if (!reason) return null

  const to = event.data?.to
  const list = Array.isArray(to) ? to : typeof to === 'string' ? [to] : []
  const emails = Array.from(
    new Set(list.map((e) => extractAddress(e)).filter((e): e is string => !!e)),
  )
  if (emails.length === 0) return null
  return { reason, emails, resendEmailId: event.data?.email_id ?? null }
}

/**
 * The send-path decision for a suppression lookup result: skip only when the address is KNOWN to be
 * suppressed. A failed lookup sends anyway — the suppression list must never block mail on its own.
 */
export function sendDecision(lookup: { ok: true; suppressed: boolean } | { ok: false; code: string }): 'send' | 'skip' {
  return lookup.ok && lookup.suppressed ? 'skip' : 'send'
}

/**
 * Settings → Business save: when the owner saves a DIFFERENT contact address, that new address's
 * suppression (if any) is removed — they chose it deliberately. Re-saving the same address (any case /
 * spacing) clears nothing, so a no-op save can't hide a real bounce. Returns the address to clear.
 */
export function suppressionToClearOnSave(previous: string | null | undefined, next: string | null | undefined): string | null {
  const prev = (previous ?? '').trim().toLowerCase()
  const nxt = (next ?? '').trim().toLowerCase()
  if (!nxt || nxt === prev) return null
  return nxt
}

/** "Name <a@b.nl>" or "a@b.nl" → "a@b.nl" (lower-cased); anything without an @ → null. */
export function extractAddress(raw: string): string | null {
  const m = /<([^>]+)>/.exec(raw)
  const addr = (m ? m[1] : raw).trim().toLowerCase()
  return addr.includes('@') && addr.indexOf('@') > 0 ? addr : null
}
