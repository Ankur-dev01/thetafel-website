// Shared Sentry options for server, edge and client.
//
// - Sends nothing outside production builds: `enabled` needs a DSN AND NODE_ENV === 'production'
//   (so `next dev` and local test runs never report, even with a DSN in .env.local).
// - `environment` comes from VERCEL_ENV ('production' | 'preview'); tracing is 10% in production only.
// - No session replay, no logs integration, no default PII, no breadcrumbs. Every event and
//   transaction goes through scrubEvent (email, phone, authorization, cookie, tokens).
// - Source maps are uploaded at build time by withSentryConfig (next.config.ts), only when
//   SENTRY_AUTH_TOKEN is set.
import { scrubEvent } from './scrub'

export function sentryOptions(dsn: string | undefined) {
  const environment = process.env.VERCEL_ENV ?? process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV
  return {
    dsn,
    enabled: Boolean(dsn) && process.env.NODE_ENV === 'production',
    environment,
    release: process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
    tracesSampleRate: environment === 'production' ? 0.1 : 0,
    sendDefaultPii: false,
    // Breadcrumbs (console, fetch URLs) can carry personal data; keep none.
    maxBreadcrumbs: 0,
    beforeSend: (event: unknown) => scrubEvent(event) as never,
    beforeSendTransaction: (event: unknown) => scrubEvent(event) as never,
  }
}
