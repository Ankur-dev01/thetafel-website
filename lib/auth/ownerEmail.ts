// lib/auth/ownerEmail.ts
//
// The login email of a user: the `profiles` row when there is one, otherwise the auth account itself.
// Some restaurants have an owner without a profiles row (older rows, manual cleanups); the admin panel
// and the owner emails must still find an address for them.

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

const CHUNK = 100

export async function ownerLoginEmails(admin: SupabaseClient, userIds: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(userIds.filter(Boolean))]
  const emails = new Map<string, string>()

  // profiles, in chunks (a long .in() list would overflow the request URL)
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { data } = await admin.from('profiles').select('id, email').in('id', ids.slice(i, i + CHUNK))
    for (const p of (data ?? []) as { id: string; email: string | null }[]) {
      if (p.email) emails.set(p.id, p.email)
    }
  }

  // anyone without a usable profile email: ask the auth account directly
  for (const id of ids) {
    if (emails.has(id)) continue
    try {
      const { data } = await admin.auth.admin.getUserById(id)
      if (data?.user?.email) emails.set(id, data.user.email)
    } catch {
      // no auth account either: the caller shows "—" / falls back to the contact email
    }
  }
  return emails
}
