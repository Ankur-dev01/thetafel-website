// lib/auth/signInDestination.ts
//
// Where a signed-in user belongs, in which language. Used right after signing in
// (/api/auth/me/destination) and by the login page for someone who is still signed in.

import 'server-only'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { resolveDestination } from '@/lib/auth/resolveDestination'
import { chooseSignInDestination } from '@/lib/auth/safeNext'
import { homePathFor } from '@/lib/dashboard/permissions'
import type { StaffRole } from '@/lib/dashboard/nav'
import { pathInLanguage, type SiteLanguage } from '@/lib/language/browserLanguage'
import { isLanguageSettled } from '@/lib/language/accountLanguage'

export type SignInDestination = {
  /**
   * ok          → go to `path`
   * no_account  → no restaurant yet (`path` = set password)
   * unavailable → restaurant suspended, cancelled or not live for staff (`path` = login with an error)
   * deactivated → every membership was switched off; the caller signs the user out
   */
  kind: 'ok' | 'no_account' | 'unavailable' | 'deactivated'
  path: string
  /** The language `path` is in. */
  language: SiteLanguage
  /** What is stored for the account now. */
  accountLanguage: SiteLanguage
}

export async function signInDestination(args: {
  /** Client acting as the user (RLS applies). */
  supabase: SupabaseClient
  user: Pick<User, 'id' | 'app_metadata'>
  /** Language of the login page. */
  pageLanguage: SiteLanguage
  /** The user picked that language on the login page just now. */
  picked: boolean
  /** ?next=…, unvalidated. */
  next: unknown
}): Promise<SignInDestination> {
  const { supabase, user, pageLanguage, picked, next } = args

  const [{ data: membershipRows }, { data: restaurant }, { data: profile }] = await Promise.all([
    supabase.from('restaurant_staff').select('role, restaurant_id, deactivated_at, language').eq('user_id', user.id),
    supabase.from('restaurants').select('status, current_onboarding_step').eq('user_id', user.id).maybeSingle(),
    supabase.from('profiles').select('locale').eq('id', user.id).maybeSingle(),
  ])
  const memberships = (membershipRows ?? []) as {
    role: StaffRole
    restaurant_id: string
    deactivated_at: string | null
    language: string | null
  }[]

  const active = memberships.filter((m) => m.deactivated_at === null)
  const accountLanguage: SiteLanguage = (active[0]?.language ?? profile?.locale) === 'en' ? 'en' : 'nl'
  const language = !picked && isLanguageSettled(accountLanguage, user.app_metadata) ? accountLanguage : pageLanguage
  const result = (kind: SignInDestination['kind'], path: string): SignInDestination => ({
    kind,
    path: pathInLanguage(path, language),
    language,
    accountLanguage,
  })

  // Staff accounts (manager / service / kitchen) belong to the dashboard of the restaurant they hold an
  // active membership at, never to onboarding.
  const activeStaff = active.find((m) => m.role !== 'owner')
  if (activeStaff) {
    const { data: staffRestaurant } = await supabase
      .from('restaurants')
      .select('status')
      .eq('id', activeStaff.restaurant_id)
      .maybeSingle()
    if (staffRestaurant?.status !== 'live') return result('unavailable', '/login?error=account_unavailable')
    // Default destination: a safe ?next= may replace it (LAUNCH-6).
    return result('ok', chooseSignInDestination({ destination: homePathFor(activeStaff.role), isDefault: true, next }))
  }
  if (memberships.length > 0 && active.length === 0 && !restaurant) {
    return result('deactivated', '/login?deactivated=1')
  }

  // Only a LIVE restaurant's dashboard is a default destination; onboarding, pending review,
  // suspended/cancelled and "no restaurant yet" (set password) are must-go and ignore ?next=.
  const resolved = resolveDestination(restaurant ?? null, 'nl')
  const path = chooseSignInDestination({ destination: resolved, isDefault: restaurant?.status === 'live', next })
  if (!restaurant) return result('no_account', path)
  if (restaurant.status === 'suspended' || restaurant.status === 'cancelled') return result('unavailable', path)
  return result('ok', path)
}
