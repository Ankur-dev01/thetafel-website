// lib/language/accountLanguage.ts
//
// The language of an account: the dashboard, the app, e-mails and push messages all follow it. Stored in
// restaurant_staff.language (active memberships) and profiles.locale, which every sender already reads.
//
// Both default to Dutch, so "nl" alone can't tell a choice from the default. The auth user's
// app_metadata.language_chosen marks a choice; English is never a default, so it always counts as one.

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { SiteLanguage } from './browserLanguage'

export const LANGUAGE_CHOSEN_KEY = 'language_chosen'

/** True when the account's language was picked by its owner, so detection must leave it alone. */
export function isLanguageSettled(language: SiteLanguage, appMetadata: unknown): boolean {
  if (language === 'en') return true
  return !!appMetadata && typeof appMetadata === 'object' && (appMetadata as Record<string, unknown>)[LANGUAGE_CHOSEN_KEY] === true
}

/**
 * Save the account language. `chosen` = the person picked it (a switch), not the browser.
 * `userId` must come from a verified session or a server-side creation, never from the client.
 */
export async function saveAccountLanguage(
  admin: SupabaseClient,
  userId: string,
  language: SiteLanguage,
  opts: { chosen: boolean },
): Promise<{ ok: boolean }> {
  const [staffRes, profileRes] = await Promise.all([
    admin.from('restaurant_staff').update({ language }).eq('user_id', userId).is('deactivated_at', null),
    admin.from('profiles').update({ locale: language }).eq('id', userId),
  ])
  if (opts.chosen) {
    const { error } = await admin.auth.admin.updateUserById(userId, { app_metadata: { [LANGUAGE_CHOSEN_KEY]: true } })
    if (error) console.error('[accountLanguage] marking the choice failed', error.message)
  }
  if (staffRes.error || profileRes.error) {
    console.error('[accountLanguage] update failed', staffRes.error?.message, profileRes.error?.message)
    return { ok: false }
  }
  return { ok: true }
}
