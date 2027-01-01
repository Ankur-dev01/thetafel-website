import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient, createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { signInDestination } from '@/lib/auth/signInDestination'
import { saveAccountLanguage } from '@/lib/language/accountLanguage'

/**
 * GET /api/auth/me/destination
 *
 * Returns the locale-prefixed path the authenticated user should be sent to.
 * Called by the login page client immediately after a successful login.
 *
 * Query params:
 *   - locale: 'nl' | 'en' (optional; defaults to 'nl'), the language of the login page
 *   - picked: '1' when the user switched to that language on the login page
 *   - next:   optional return path; validated by chooseSignInDestination / safeNextPath
 *
 * The path is in the account's own language when that was ever chosen, otherwise in the login page's
 * language, which is then saved for the account so that its e-mails and notifications match.
 *
 * Returns: 200 { destination: string }
 *          401 { error: 'not_authenticated' } if the session is missing
 */
export async function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams
  const pageLanguage = params.get('locale') === 'en' ? 'en' : 'nl'
  const picked = params.get('picked') === '1'

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'not_authenticated' }, { status: 401 })
  }

  const result = await signInDestination({ supabase, user, pageLanguage, picked, next: params.get('next') })

  if (result.kind === 'deactivated') {
    await supabase.auth.signOut()
  } else if (picked || result.language !== result.accountLanguage) {
    // Never blocks the sign-in.
    try {
      await saveAccountLanguage(await createSupabaseServerClientAdmin(), user.id, result.language, { chosen: picked })
    } catch (err) {
      console.error('[me/destination] saving the language failed', err)
    }
  }

  return NextResponse.json({ destination: result.path }, { status: 200 })
}
