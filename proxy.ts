import { NextRequest, NextResponse } from 'next/server'
import createMiddleware from 'next-intl/middleware'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { APP_VIEW_HEADER, APP_VIEW_PARAM } from '@/lib/appView/appView'
import { englishRedirectPath, LANGUAGE_COOKIE } from '@/lib/language/browserLanguage'
import { lookupSlugAliasRest } from '@/lib/restaurants/slugAliasRest'

// next-intl routing config
const intlMiddleware = createMiddleware({
  locales: ['nl', 'en'],
  defaultLocale: 'nl',
  localePrefix: 'as-needed',
  // next-intl's own detection stays off: it would also redirect guest pages, e-mail links and bots.
  // The first-visit language is handled below (step 3).
  localeDetection: false,
})

const RESTAURANT_PATH = /^(\/en)?\/r\/([^/]+)(\/.*)?$/

export async function proxy(request: NextRequest) {
  // Step 0: a restaurant link with an OLD slug (restaurant_slug_history) is a
  // permanent redirect to the same path under the current slug: /en prefix, the
  // rest of the path and the query string (?embed=1, ?t=…, ?qr=1) are kept.
  const pathMatch = RESTAURANT_PATH.exec(request.nextUrl.pathname)
  if (pathMatch) {
    const current = await lookupSlugAliasRest(pathMatch[2])
    if (current) {
      const target = request.nextUrl.clone()
      target.pathname = `${pathMatch[1] ?? ''}/r/${current}${pathMatch[3] ?? ''}`
      return NextResponse.redirect(target, 308)
    }
  }

  // Step 1: refresh the Supabase session, BEFORE next-intl builds the response. The refreshed cookies go
  // onto the request first, so the page rendered by this same request sees the new session. Built the other
  // way round, the page got the expired one, and someone coming back the next day could land on /login.
  //
  // Note: API routes are excluded from this proxy entirely (see matcher below). They call
  // createSupabaseServerClient() directly and refresh their own session via cookies.
  const sessionCookies: { name: string; value: string; options: CookieOptions }[] = []
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_PROD_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PROD_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            // Mirror onto the request so anything downstream in this same request sees it
            request.cookies.set(name, value)
            // And keep it for the response, so the browser persists it
            sessionCookies.push({ name, value, options })
          })
        },
      },
    }
  )
  // This call is what actually triggers a token refresh when the access token is near
  // expiry. Per Supabase docs, do NOT add logic between createServerClient and getUser:
  // it must run uninterrupted.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const withSession = (response: NextResponse) => {
    sessionCookies.forEach(({ name, value, options }) => response.cookies.set({ name, value, ...options }))
    return response
  }

  // Full page loads only: client-side navigations ask for data, not text/html, and are already in the right
  // language. Pages opened from the mobile app come in the app's language.
  const { pathname } = request.nextUrl
  const isPageLoad = request.method === 'GET' && (request.headers.get('accept') ?? '').includes('text/html')
  if (isPageLoad && request.nextUrl.searchParams.get(APP_VIEW_PARAM) !== '1') {
    // Step 2: someone who is still signed in and opens the homepage anew (typed, bookmark, search result)
    // goes to their dashboard. Clicking through to the homepage from the site itself still shows it.
    const isHome = pathname === '/' || pathname === '/en'
    const arrivedFrom = request.headers.get('sec-fetch-site')
    if (isHome && user && (arrivedFrom === 'none' || arrivedFrom === 'cross-site')) {
      if (await hasDashboard(supabase, user.id)) {
        const target = request.nextUrl.clone()
        target.pathname = pathname === '/en' ? '/en/dashboard' : '/dashboard'
        target.search = ''
        return withSession(NextResponse.redirect(target, 307))
      }
    }

    // Step 3: first visit, or a language picked earlier: English goes to /en (lib/language/browserLanguage.ts).
    const english = englishRedirectPath({
      pathname,
      cookie: request.cookies.get(LANGUAGE_COOKIE)?.value,
      acceptLanguage: request.headers.get('accept-language'),
    })
    if (english) {
      const target = request.nextUrl.clone()
      target.pathname = english
      const redirect = NextResponse.redirect(target, 307)
      redirect.headers.set('Vary', 'Accept-Language, Cookie')
      redirect.headers.set('Cache-Control', 'private, no-store')
      return withSession(redirect)
    }
  }

  // Step 4: run next-intl. Returns either a redirect/rewrite or a passthrough response.
  // /admin (the internal admin panel) is not localized: it skips next-intl (no /nl rewrite) but
  // still gets the Supabase session refresh above, which its two-factor check relies on.
  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/')
  const response = withSession(
    isAdminPath ? NextResponse.next({ request: { headers: request.headers } }) : intlMiddleware(request)
  )

  // Inject the request pathname so server components (e.g. onboarding layout)
  // can conditionally skip wrappers for auth sub-pages like /set-password.
  response.headers.set('x-pathname', request.nextUrl.pathname)
  // Opened from the mobile app: the sign-in redirect must keep that (lib/appView/appView.ts).
  if (request.nextUrl.searchParams.get(APP_VIEW_PARAM) === '1') {
    response.headers.set(APP_VIEW_HEADER, '1')
  }

  return response
}

/** Owner of a restaurant that isn't closed, or an active team member. Internal admins have neither. */
async function hasDashboard(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const [{ data: owned }, { data: staff }] = await Promise.all([
    supabase.from('restaurants').select('status').eq('user_id', userId).limit(1),
    supabase.from('restaurant_staff').select('role').eq('user_id', userId).is('deactivated_at', null).limit(1),
  ])
  if (owned?.length) return owned[0].status !== 'suspended' && owned[0].status !== 'cancelled'
  return !!staff?.length
}

export const config = {
  // Run the proxy on every request EXCEPT:
  //  - api          → all API routes handle their own auth via createSupabaseServerClient.
  //                   Excluded from next-intl too (they are not localized).
  //  - _next        → Next.js internals (static, image, etc.)
  //  - _vercel      → Vercel internals
  //  - .*\\..*      → any file with an extension (.png, .jpg, .ico, favicon, etc.)
  //  - q/           → short-URL QR redirect route (app/q/[qrToken]/route.ts), not localized.
  matcher: ['/((?!api|_next|_vercel|q/|.*\\..*).*)'],
}