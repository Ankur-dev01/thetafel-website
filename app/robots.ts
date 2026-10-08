import type { MetadataRoute } from 'next'
import { PRODUCTION_ORIGIN } from '@/lib/url/publicOrigin'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin', '/dashboard', '/en/dashboard', '/r/_*', '/en/r/_*'],
    },
    sitemap: `${PRODUCTION_ORIGIN}/sitemap.xml`,
  }
}
