// app/api/dashboard/push-token/route.ts
//
// LAUNCH-2: the staff app registers its Expo push token here so the server can push new
// orders and bookings to a locked phone.
//   POST   { expo_token, platform: 'ios' | 'android' }  → upsert by token for the caller
//   DELETE { expo_token }                                → remove the caller's token (logout)
// Auth: cookie or Bearer, any ACTIVE staff member (same gate as GET /api/dashboard/me).
// Contract: docs/MOBILE_API_CONTRACT.md §5.

import { NextResponse, type NextRequest } from 'next/server'
import { resolveFeatureContext, NO_STORE } from '@/lib/dashboard/guests/guard'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { checkConsumerRateLimit } from '@/lib/consumer/rateLimit'
import { EXPO_TOKEN_RE } from '@/lib/push/send'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** A device can only be one person's at a time, but one person has few devices. */
const MAX_TOKENS_PER_USER = 10

async function readBody(req: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export async function POST(req: NextRequest) {
  const resolved = await resolveFeatureContext('account.self_edit', 'starter', { write: false })
  if (!resolved.ok) return resolved.response
  const { user, restaurantId } = resolved.ctx

  const rl = await checkConsumerRateLimit('push_token_register', user.id)
  if (!rl.allowed) {
    return NextResponse.json({ ok: false, code: 'rate_limited' }, { status: 429, headers: NO_STORE })
  }

  const body = await readBody(req)
  const token = typeof body?.expo_token === 'string' ? body.expo_token.trim() : ''
  const platform = body?.platform
  if (!body || !EXPO_TOKEN_RE.test(token) || token.length > 200) {
    return NextResponse.json({ ok: false, code: 'invalid_token' }, { status: 400, headers: NO_STORE })
  }
  if (platform !== 'ios' && platform !== 'android') {
    return NextResponse.json({ ok: false, code: 'invalid_platform' }, { status: 400, headers: NO_STORE })
  }

  const admin = await createSupabaseServerClientAdmin()
  const { error } = await admin.from('staff_push_tokens').upsert(
    {
      expo_token: token,
      user_id: user.id,
      restaurant_id: restaurantId,
      platform,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: 'expo_token' },
  )
  if (error) {
    console.error('[push-token] upsert failed', { code: error.code })
    return NextResponse.json({ ok: false, code: 'db_error' }, { status: 500, headers: NO_STORE })
  }

  // Keep the table bounded: drop this user's oldest tokens beyond the cap.
  const { data: mine } = await admin
    .from('staff_push_tokens')
    .select('id')
    .eq('user_id', user.id)
    .order('last_seen_at', { ascending: false })
  const surplus = (mine ?? []).slice(MAX_TOKENS_PER_USER).map((r) => r.id as string)
  if (surplus.length > 0) await admin.from('staff_push_tokens').delete().in('id', surplus)

  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}

export async function DELETE(req: NextRequest) {
  const resolved = await resolveFeatureContext('account.self_edit', 'starter', { write: false })
  if (!resolved.ok) return resolved.response
  const { user } = resolved.ctx

  const body = await readBody(req)
  const token = typeof body?.expo_token === 'string' ? body.expo_token.trim() : ''
  if (!body || !EXPO_TOKEN_RE.test(token)) {
    return NextResponse.json({ ok: false, code: 'invalid_token' }, { status: 400, headers: NO_STORE })
  }

  // Only the caller's own token: nobody can unregister somebody else's device.
  const admin = await createSupabaseServerClientAdmin()
  const { error } = await admin.from('staff_push_tokens').delete().eq('expo_token', token).eq('user_id', user.id)
  if (error) {
    console.error('[push-token] delete failed', { code: error.code })
    return NextResponse.json({ ok: false, code: 'db_error' }, { status: 500, headers: NO_STORE })
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
