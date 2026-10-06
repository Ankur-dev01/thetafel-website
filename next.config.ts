import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'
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

export default withNextIntl(nextConfig)