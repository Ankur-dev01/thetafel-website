// Shared Sentry options for server, edge and client.
//
// - Sends nothing outside production builds: `enabled` needs a DSN AND NODE_ENV === 'production'
//   (so `next dev` and local test runs never report, even with a DSN in .env.local).
// - `environment` comes from VERCEL_ENV ('production' | 'preview'); tracing is 10% in production only.
// - No session replay, no logs integration, no breadcrumbs. `dataCollection` switches off everything
//   personal the SDK would collect by itself: since v11 it is all ON by default, and the old
//   `sendDefaultPii: false` no longer exists.
// - What is left is scrubbed: errors by scrubEvent, trace spans by scrubSpan (lib/monitoring/scrub.ts).
//   `beforeSendTransaction` is ignored by v11 (spans are streamed), so spans need `beforeSendSpan`.
// - Source maps are uploaded at build time by withSentryConfig (next.config.ts), only when
//   SENTRY_AUTH_TOKEN is set.
import type { init } from '@sentry/nextjs'
import { scrubEvent, scrubSpan } from './scrub'

type DataCollection = NonNullable<NonNullable<Parameters<typeof init>[0]>['dataCollection']>

// No visitor IP or user, cookies, headers, request/response bodies, URL queries, database values,
// or variables from the code that failed.
const NO_PERSONAL_DATA: DataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
}

export function sentryOptions(dsn: string | undefined) {
  const environment = process.env.VERCEL_ENV ?? process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV
  return {
    dsn,
    enabled: Boolean(dsn) && process.env.NODE_ENV === 'production',
    environment,
    release: process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
    tracesSampleRate: environment === 'production' ? 0.1 : 0,
    dataCollection: NO_PERSONAL_DATA,
    // Breadcrumbs (console, fetch URLs) can carry personal data; keep none.
    maxBreadcrumbs: 0,
    beforeSend: (event: unknown) => scrubEvent(event) as never,
    beforeSendSpan: scrubSpan,
  }
}
