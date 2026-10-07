// GET /api/health — public uptime probe (no auth).
//
// Does ONE cheap database read (platform_flags via the service role) with a 3 s
// timeout. 200 { ok: true, db: "ok", time } when the database answers,
// 503 { ok: false, db: "down" } otherwise. The body never carries secrets or
// internal data. Lightly rate-limited per IP (a 1-minute uptime monitor is far
// below the limit); if the limiter itself is unavailable the probe still answers.

import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { checkConsumerRateLimit, getCallerIp } from '@/lib/consumer/rateLimit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const DB_TIMEOUT_MS = 3000
const NO_STORE = { 'Cache-Control': 'no-store' } as const

async function dbIsUp(): Promise<boolean> {
  try {
    const admin = await createSupabaseServerClientAdmin()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), DB_TIMEOUT_MS)
    try {
      const { error } = await admin
        .from('platform_flags')
        .select('key')
        .limit(1)
        .abortSignal(controller.signal)
      return !error
    } finally {
      clearTimeout(timer)
    }
  } catch {
    return false
  }
}

export async function GET(req: NextRequest) {
  try {
    const rl = await checkConsumerRateLimit('health_probe', getCallerIp(req))
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, code: 'rate_limited' },
        { status: 429, headers: { ...NO_STORE, 'Retry-After': String(rl.retryAfterSeconds ?? 60) } },
      )
    }
  } catch {
    // limiter unavailable → still answer the probe
  }

  if (await dbIsUp()) {
    return NextResponse.json({ ok: true, db: 'ok', time: new Date().toISOString() }, { headers: NO_STORE })
  }
  return NextResponse.json({ ok: false, db: 'down' }, { status: 503, headers: NO_STORE })
}
