import { NextRequest, NextResponse } from 'next/server'
import createMiddleware from 'next-intl/middleware'
import { createServerClient } from '@supabase/ssr'
import { APP_VIEW_HEADER, APP_VIEW_PARAM } from '@/lib/appView/appView'
import { lookupSlugAliasRest } from '@/lib/restaurants/slugAliasRest'

// next-intl routing config
const intlMiddleware = createMiddleware({
  locales: ['nl', 'en'],
  defaultLocale: 'nl',
  localePrefix: 'as-needed',
  // Disable auto-redirect based on Accept-Language/cookies so that:
  // - Dutch is always at / (regardless of browser language)
  // - English is always at /en
  // - Users switch manually via the language toggle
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

  // Step 1: run next-intl. Returns either a redirect/rewrite or a passthrough response.
  // /admin (the internal admin panel) is not localized: it skips next-intl (no /nl rewrite) but
  // still gets the Supabase session refresh below, which its two-factor check relies on.
  const { pathname } = request.nextUrl
  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/')
  const response = isAdminPath ? NextResponse.next() : intlMiddleware(request)

  // Step 2: refresh the Supabase session by reading cookies from the request and writing
  // any updated cookies onto the response that next-intl produced. This keeps server
  // components and server actions in sync with the latest auth state.
  //
  // Note: API routes are excluded from this proxy entirely (see matcher below). They call
  // createSupabaseServerClient() directly and refresh their own session via cookies.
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
            // And onto the response so the browser persists it
            response.cookies.set({ name, value, ...options })
          })
        },
      },
    }
  )

  // This call is what actually triggers a token refresh when the access token is near
  // expiry. Per Supabase docs, do NOT add logic between createServerClient and getUser —
  // it must run uninterrupted.
  await supabase.auth.getUser()

  // Inject the request pathname so server components (e.g. onboarding layout)
  // can conditionally skip wrappers for auth sub-pages like /set-password.
  response.headers.set('x-pathname', request.nextUrl.pathname)
  // Opened from the mobile app: the sign-in redirect must keep that (lib/appView/appView.ts).
  if (request.nextUrl.searchParams.get(APP_VIEW_PARAM) === '1') {
    response.headers.set(APP_VIEW_HEADER, '1')
  }

  return response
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