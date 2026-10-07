import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/dashboard', '/en/dashboard', '/r/_*', '/en/r/_*'],
    },
    sitemap: 'https://thetafel.nl/sitemap.xml',
  }
}
