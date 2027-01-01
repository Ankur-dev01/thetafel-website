'use server';

import { createSupabaseServerClient, createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { saveAccountLanguage } from '@/lib/language/accountLanguage';

// Saves the signed-in user's language (dashboard, app, e-mails, notifications).
// `detected` = it comes from the browser, not from a switch the user pressed.
// The user id comes from the verified session, never from the client.
// Fire-and-forget: callers should not await this; navigation happens client-side.
export async function updateLocalePreference(locale: 'nl' | 'en', detected = false) {
  if (locale !== 'nl' && locale !== 'en') return;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  try {
    await saveAccountLanguage(await createSupabaseServerClientAdmin(), user.id, locale, { chosen: detected !== true });
  } catch (err) {
    console.error('[updateLocalePreference] failed', err);
  }
}
