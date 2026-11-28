import 'server-only'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { sendDecision, type SuppressionDecision } from './resendWebhook'

/**
 * Read / write the email_suppressions table (migration 041, service role only). LAUNCH-5 U1.
 * A failed LOOKUP never blocks a send: callers treat { ok: false } as "not suppressed" and log it.
 */

export type SuppressionLookup = { ok: true; suppressed: boolean } | { ok: false; code: string }

export async function lookupSuppression(email: string): Promise<SuppressionLookup> {
  const addr = email.trim().toLowerCase()
  if (!addr) return { ok: true, suppressed: false }
  try {
    const admin = await createSupabaseServerClientAdmin()
    const { data, error } = await admin.from('email_suppressions').select('id').eq('email_lower', addr).maybeSingle()
    if (error) return { ok: false, code: error.code ?? 'lookup_failed' }
    return { ok: true, suppressed: !!data }
  } catch (err) {
    return { ok: false, code: err instanceof Error ? 'exception' : 'unknown' }
  }
}

/**
 * The send-path guard: true only when the address is known to be suppressed. A lookup failure is
 * logged (code only, no address) and treated as "send anyway".
 */
export async function shouldSkipSuppressed(email: string, where: string): Promise<boolean> {
  const r = await lookupSuppression(email)
  if (!r.ok) console.error(`[email-suppression] lookup failed in ${where}; sending anyway`, { code: r.code })
  return sendDecision(r) === 'skip'
}

/** Insert or refresh suppressions from a verified webhook event. first_seen_at is kept on refresh. */
export async function recordSuppressions(d: SuppressionDecision): Promise<{ ok: boolean; code?: string }> {
  const admin = await createSupabaseServerClientAdmin()
  const now = new Date().toISOString()
  const { error } = await admin.from('email_suppressions').upsert(
    d.emails.map((email_lower) => ({
      email_lower,
      reason: d.reason,
      last_event_at: now,
      resend_email_id: d.resendEmailId,
    })),
    { onConflict: 'email_lower' },
  )
  return error ? { ok: false, code: error.code ?? 'upsert_failed' } : { ok: true }
}

export async function removeSuppression(email: string): Promise<void> {
  const addr = email.trim().toLowerCase()
  if (!addr) return
  const admin = await createSupabaseServerClientAdmin()
  const { error } = await admin.from('email_suppressions').delete().eq('email_lower', addr)
  if (error) console.error('[email-suppression] remove failed', { code: error.code })
}
