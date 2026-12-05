// lib/security/headers.ts
//
// Security headers for next.config.ts (imported with a RELATIVE path — the
// config file is not run through the "@/" alias).
//
// Framing: every route is `X-Frame-Options: DENY` + CSP `frame-ancestors 'none'`
// EXCEPT the widget routes (/r/:slug/book, /r/:slug/order and everything under
// them, plus /r/:slug/widget, nl + /en), which restaurants embed in their own sites via <iframe> and which the
// dashboard Share page previews: those get `frame-ancestors *` and NO
// X-Frame-Options (X-Frame-Options has no allow-list value, so it cannot coexist).
//
// CSP: ENFORCING since LAUNCH-1 (zero violations in a click-through of dev + production build,
// see tests/e2e/security/csp-violations.spec.ts). Header name follows CSP_MODE below,
// controlled by CSP_MODE below. Documented exception: `script-src 'unsafe-inline'`
// — Next.js injects inline bootstrap/RSC scripts and a nonce setup would force
// every page to render dynamically through the proxy. `unsafe-eval` is NEVER set
// in production (dev only, for React's dev tooling).

export type CspMode = 'enforce' | 'report-only'

/** Flip to 'report-only' to roll the policy back without touching anything else. */
export const CSP_MODE = 'enforce' as CspMode

const SUPABASE_HTTP = (process.env.NEXT_PUBLIC_SUPABASE_PROD_URL ?? 'https://ipjzrprddlsxjsiiozgh.supabase.co').replace(/\/$/, '')
const SUPABASE_WS = SUPABASE_HTTP.replace(/^https:/, 'wss:')

const isDev = process.env.NODE_ENV !== 'production'

export function buildCsp(frameAncestors: "'none'" | '*'): string {
  const script = [
    "'self'",
    "'unsafe-inline'", // documented exception (see header comment)
    ...(isDev ? ["'unsafe-eval'"] : []),
    'https://plausible.io', // analytics, only loaded after cookie consent
    'https://challenges.cloudflare.com', // Turnstile
  ]
  const connect = [
    "'self'",
    SUPABASE_HTTP,
    SUPABASE_WS,
    'https://plausible.io',
    'https://challenges.cloudflare.com',
    'https://*.sentry.io', // error reporting (only active when a DSN is configured)
    ...(isDev ? ['ws://localhost:*', 'http://localhost:*'] : []),
  ]
  const directives: Array<[string, string[]]> = [
    ['default-src', ["'self'"]],
    ['script-src', script],
    ['style-src', ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com']],
    ['font-src', ["'self'", 'data:', 'https://fonts.gstatic.com']],
    ['img-src', ["'self'", 'data:', 'blob:', SUPABASE_HTTP]],
    ['media-src', ["'self'", 'data:', 'blob:']],
    ['connect-src', connect],
    // The dashboard Share page previews the public booking widget (iframe of the
    // production booking URL), hence the two site origins next to Turnstile.
    ['frame-src', ["'self'", 'https://challenges.cloudflare.com', 'https://www.thetafel.nl', 'https://thetafel.nl']],
    ['worker-src', ["'self'", 'blob:']],
    ['manifest-src', ["'self'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    // Mollie checkout is reached by a full-page navigation; form-action also
    // covers redirects after a form POST in some browsers.
    ['form-action', ["'self'", 'https://www.mollie.com', 'https://*.mollie.com']],
    ['frame-ancestors', [frameAncestors]],
  ]
  return directives.map(([name, values]) => `${name} ${values.join(' ')}`).join('; ')
}

const CSP_HEADER = CSP_MODE === 'enforce' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only'

const BASE_HEADERS = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(self)' },
]

/** Routes that may be framed by other sites (booking widget). Kept in one place. */
export const EMBEDDABLE_SOURCES = [
  '/r/:slug/book/:path*',
  '/en/r/:slug/book/:path*',
  // Takeaway journey (menu, pickup time, details, confirmation): opened by the
  // website widget. Payment itself never runs in the frame (see /pay handoff).
  '/r/:slug/order/:path*',
  '/en/r/:slug/order/:path*',
  // Website-widget chooser (Reserveren / Afhalen).
  '/r/:slug/widget',
  '/en/r/:slug/widget',
] as const

/** Matches every path EXCEPT the embeddable routes above (nl + /en). */
const NOT_EMBEDDABLE = '/:path((?!(?:en/)?r/[^/]+/(?:book|order|widget)(?:/|$)).*)'

export function securityHeaders() {
  return [
    { source: '/:path*', headers: BASE_HEADERS },
    {
      source: NOT_EMBEDDABLE,
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: CSP_HEADER, value: buildCsp("'none'") },
      ],
    },
    ...EMBEDDABLE_SOURCES.map((source) => ({
      source,
      headers: [{ key: CSP_HEADER, value: buildCsp('*') }],
    })),
  ]
}
