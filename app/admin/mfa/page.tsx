import { redirect } from 'next/navigation'
import { requirePlatformAdmin } from '@/lib/admin/auth'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import MfaClient from './MfaClient'

export const dynamic = 'force-dynamic'

/**
 * /admin/mfa: second step for platform admins. Reachable only by a signed-in platform admin
 * (everyone else gets the normal 404). Already aal2 → straight to /admin.
 */
export default async function AdminMfaPage() {
  const ctx = await requirePlatformAdmin({ allowAal1: true })

  const supabase = await createSupabaseServerClient()
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (aal?.currentLevel === 'aal2') redirect('/admin')

  const { data: factors } = await supabase.auth.mfa.listFactors()
  const verified = (factors?.totp ?? []).find((f) => f.status === 'verified') ?? null

  return (
    <main className="min-h-screen bg-[#fdfaf5] px-4 py-16 text-[#1e1508]" style={{ fontFamily: 'var(--font-jost), Jost, sans-serif' }}>
      <title>The Tafel admin: sign in</title>
      <meta name="robots" content="noindex, nofollow" />
      <div className="mx-auto w-full max-w-[420px] rounded-2xl border border-[#f0e8d8] bg-white p-6 shadow-sm">
        <p className="text-[11px] uppercase tracking-[0.14em] text-[#8c8577]">The Tafel admin</p>
        <h1 className="mt-1 text-[22px] font-semibold">Two-factor sign-in</h1>
        <p className="mt-2 text-[13px] text-[#8c8577]">Signed in as {ctx.email ?? 'admin'}.</p>
        <MfaClient factorId={verified?.id ?? null} />
      </div>
    </main>
  )
}
