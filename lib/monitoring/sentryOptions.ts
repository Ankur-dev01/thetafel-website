// Shared Sentry options for server, edge and client. Errors only: no tracing,
// no session replay, no default PII, and every event goes through scrubEvent
// (email, phone, authorization, cookie, tokens). No webpack plugin and no
// source-map upload: next.config.ts is deliberately NOT wrapped in withSentryConfig.
import { scrubEvent } from './scrub'

export function sentryOptions(dsn: string | undefined) {
  return {
    dsn,
    enabled: Boolean(dsn),
    tracesSampleRate: 0,
    sendDefaultPii: false,
    // Breadcrumbs (console, fetch URLs) can carry personal data; keep none.
    maxBreadcrumbs: 0,
    beforeSend: (event: unknown) => scrubEvent(event) as never,
  }
}
