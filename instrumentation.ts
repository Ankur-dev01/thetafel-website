// Error reporting (Sentry), server and edge. Does nothing unless SENTRY_DSN is set.
// See docs/RUNBOOK_MONITORING.md and lib/monitoring/sentryOptions.ts.
import * as Sentry from '@sentry/nextjs'
import { sentryOptions } from '@/lib/monitoring/sentryOptions'

export function register() {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN
  if (!dsn) return
  if (process.env.NEXT_RUNTIME === 'nodejs' || process.env.NEXT_RUNTIME === 'edge') {
    Sentry.init(sentryOptions(dsn))
  }
}

export const onRequestError = Sentry.captureRequestError
