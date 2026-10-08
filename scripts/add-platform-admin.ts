/**
 * Make an existing user a platform admin (access to /admin, behind two-factor login).
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/add-platform-admin.ts <login email>
 *
 * The user must already exist (sign up / be invited first). Safe to re-run: it just confirms the row.
 * Prints the result only: no tokens, no keys.
 *
 * After running it: sign in at /login with that account, open /admin, and enrol the authenticator
 * app once (QR code). From then on every /admin visit asks for a 6-digit code.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

async function findUserId(admin: SupabaseClient, email: string): Promise<string | null> {
  const { data: profile } = await admin.from('profiles').select('id').eq('email', email).maybeSingle()
  if (profile?.id) return profile.id as string

  // Fallback: scan auth users (small user base).
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    const hit = data.users.find((u) => u.email?.toLowerCase() === email)
    if (hit) return hit.id
    if (data.users.length < 200) break
  }
  return null
}

async function main() {
  const email = (process.argv[2] ?? '').trim().toLowerCase()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Usage: npx tsx --env-file=.env.local scripts/add-platform-admin.ts <login email>')
    process.exit(1)
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_PROD_URL
  const key = process.env.SUPABASE_PROD_SERVICE_ROLE_KEY
  if (!url || !key) {
    console.error('NEXT_PUBLIC_SUPABASE_PROD_URL / SUPABASE_PROD_SERVICE_ROLE_KEY missing (use --env-file=.env.local)')
    process.exit(1)
  }

  const admin = createClient(url, key, { auth: { persistSession: false } })
  const userId = await findUserId(admin, email)
  if (!userId) {
    console.error(`No user with email ${email}. They need an account first.`)
    process.exit(1)
  }

  const { error } = await admin
    .from('platform_admins')
    .upsert({ user_id: userId, note: 'added via scripts/add-platform-admin.ts' }, { onConflict: 'user_id' })
  if (error) {
    console.error('Could not add the admin:', error.message)
    process.exit(1)
  }

  const { count } = await admin.from('platform_admins').select('user_id', { count: 'exact', head: true })
  console.log(`OK: ${email} is a platform admin (user ${userId}). Total platform admins: ${count ?? '?'}.`)
  console.log('Next: sign in at /login, open /admin, enrol the authenticator app (QR code) once.')
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
