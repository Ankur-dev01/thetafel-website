// lib/admin/auth.ts
//
// The ONE place that decides who may use /admin and /api/admin/*.
//
//   1. a signed-in user (cookie session, validated with Supabase),
//   2. who has a row in platform_admins (service role read, every request),
//   3. and whose session is aal2, i.e. a TOTP code was verified in this session.
//
// What a caller sees:
//   not signed in / not an admin → 404 (pages: notFound(); API: 404 JSON). Nothing reveals
//                                   that /admin exists.
//   admin without aal2           → pages redirect to /admin/mfa; API answers 403 mfa_required.
//
// Admin pages call requirePlatformAdmin(); admin API routes call requirePlatformAdminApi().

import 'server-only'
import { notFound, redirect } from 'next/navigation'
import { NextResponse } from 'next/server'
import { createSupabaseServerClient, createSupabaseServerClientAdmin } from '@/lib/supabase/server'

export type AdminContext = {
  userId: string
  email: string | null
}

type Resolution =
  | { kind: 'anonymous' }
  | { kind: 'not_admin' }
  | { kind: 'needs_mfa'; ctx: AdminContext }
  | { kind: 'ok'; ctx: AdminContext }

export async function resolvePlatformAdmin(): Promise<Resolution> {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { kind: 'anonymous' }

  const admin = await createSupabaseServerClientAdmin()
  const { data: row } = await admin.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle()
  if (!row) return { kind: 'not_admin' }

  const ctx: AdminContext = { userId: user.id, email: user.email ?? null }
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  return aal?.currentLevel === 'aal2' ? { kind: 'ok', ctx } : { kind: 'needs_mfa', ctx }
}

/** For admin pages. `allowAal1` is only for /admin/mfa itself. */
export async function requirePlatformAdmin(opts: { allowAal1?: boolean } = {}): Promise<AdminContext> {
  const r = await resolvePlatformAdmin()
  if (r.kind === 'anonymous' || r.kind === 'not_admin') notFound()
  if (r.kind === 'needs_mfa') {
    if (opts.allowAal1) return r.ctx
    redirect('/admin/mfa')
  }
  return r.ctx
}

/** For admin API routes. */
export async function requirePlatformAdminApi(): Promise<
  { ok: true; ctx: AdminContext } | { ok: false; response: NextResponse }
> {
  const headers = { 'Cache-Control': 'no-store' }
  const r = await resolvePlatformAdmin()
  if (r.kind === 'anonymous' || r.kind === 'not_admin') {
    return { ok: false, response: NextResponse.json({ error: 'not_found' }, { status: 404, headers }) }
  }
  if (r.kind === 'needs_mfa') {
    return { ok: false, response: NextResponse.json({ error: 'mfa_required' }, { status: 403, headers }) }
  }
  return { ok: true, ctx: r.ctx }
}
