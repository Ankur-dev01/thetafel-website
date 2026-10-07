import type { MetadataRoute } from 'next'
import { PRODUCTION_ORIGIN } from '@/lib/url/publicOrigin'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: PRODUCTION_ORIGIN,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 1,
    },
    {
      url: `${PRODUCTION_ORIGIN}/en`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${PRODUCTION_ORIGIN}/privacybeleid`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.5,
    },
    {
      url: `${PRODUCTION_ORIGIN}/algemene-voorwaarden`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.5,
    },
    {
      url: `${PRODUCTION_ORIGIN}/en/algemene-voorwaarden`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.5,
    },
    {
      url: `${PRODUCTION_ORIGIN}/verwerkersovereenkomst`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: `${PRODUCTION_ORIGIN}/en/verwerkersovereenkomst`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.4,
    },
  ]
}
