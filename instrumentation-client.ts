// Sentry, browser: errors and 10% tracing in production only (see lib/monitoring/sentryOptions.ts).
// Does nothing unless NEXT_PUBLIC_SENTRY_DSN is set. Session replay is OFF on purpose: it would
// record guests' screens (names, emails, phone numbers), a GDPR risk. No Replay integration is added.
import * as Sentry from '@sentry/nextjs'
import { sentryOptions } from '@/lib/monitoring/sentryOptions'

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
if (dsn) {
  Sentry.init({
    ...sentryOptions(dsn),
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
  })
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
