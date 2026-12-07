import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'
import { withSentryConfig } from '@sentry/nextjs/config'
import { securityHeaders } from './lib/security/headers'

const withNextIntl = createNextIntlPlugin('./i18n.ts')

const nextConfig: NextConfig = {
  images: {
    formats: ['image/webp'],
  },
  outputFileTracingIncludes: {
    '/api/v1/restaurants/qr/generate': ['./lib/qr/fonts/**'],
    '/api/consumer/privacy/data-request/verify': ['./lib/consumer/privacy/fonts/**'],
    '/api/consumer/privacy/data-deletion/verify': ['./lib/consumer/privacy/fonts/**'],
    // PDFs that read the same bundled fonts from disk at runtime.
    '/api/dashboard/billing/receipt/[paymentId]': ['./lib/consumer/privacy/fonts/**'],
    '/api/dashboard/reports/monthly': ['./lib/consumer/privacy/fonts/**'],
  },
  experimental: {
    staleTimes: {
      dynamic: 0,
      static: 180,
    },
  },
  async redirects() {
    return [
      { source: '/privacy/data-request', destination: '/privacybeleid/data-request', permanent: true },
      { source: '/privacy/data-request/verify', destination: '/privacybeleid/data-request/verify', permanent: true },
      { source: '/en/privacy/data-request', destination: '/en/privacybeleid/data-request', permanent: true },
      { source: '/en/privacy/data-request/verify', destination: '/en/privacybeleid/data-request/verify', permanent: true },
    ]
  },
  // Security headers live in lib/security/headers.ts (HSTS, nosniff, referrer,
  // permissions, framing rules incl. the embeddable booking widget exemption, CSP).
  async headers() {
    return securityHeaders()
  },
}

// Source maps are uploaded only when SENTRY_AUTH_TOKEN (+ SENTRY_ORG / SENTRY_PROJECT) is set.
// Without a token the build behaves as before: nothing is uploaded and no build telemetry is sent.
export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  widenClientFileUpload: true,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
})