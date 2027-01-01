import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { signInDestination } from '@/lib/auth/signInDestination'
import { APP_VIEW_PARAM, withAppView } from '@/lib/appView/appView'
import LoginForm from './LoginForm'

export const dynamic = 'force-dynamic'

/**
 * Someone who is still signed in goes straight to their dashboard (or the page in ?next=). Everyone else
 * gets the form, including accounts without a restaurant and restaurants that are not available.
 */
export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { locale } = await params
  const query = await searchParams

  let destination: string | null = null
  if (!query.error && !query.deactivated) {
    try {
      const supabase = await createSupabaseServerClient()
      // The dashboard checks getClaims(); ask the same question here, or the two could send a visitor back
      // and forth.
      const { data: claimsData } = await supabase.auth.getClaims()
      if (claimsData?.claims?.sub) {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (user) {
          const result = await signInDestination({
            supabase,
            user,
            pageLanguage: locale === 'en' ? 'en' : 'nl',
            picked: false,
            next: query.next,
          })
          if (result.kind === 'ok') destination = withAppView(result.path, query[APP_VIEW_PARAM] === '1')
        }
      }
    } catch (err) {
      console.error('[login] session check failed, showing the form', err)
    }
  }
  if (destination) redirect(destination)

  return <LoginForm />
}
