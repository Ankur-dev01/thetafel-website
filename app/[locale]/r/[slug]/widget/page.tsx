// app/[locale]/r/[slug]/widget/page.tsx
//
// First screen of the website widget (public/widget.js): the guest picks
// "Reserveren" or "Afhalen". A restaurant that offers only one of the two
// skips this screen and goes straight into that journey. Rendered inside the
// widget's frame on the restaurant's own website (`?embed=1`), so the Tafel
// top bar and footer are hidden (HideInEmbed).

import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { resolveRestaurantBySlug } from '@/lib/consumer/resolveRestaurant'
import { WidgetChooser } from '@/components/consumer/WidgetChooser'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

const EMBED_QUERY = '?embed=1&via=widget'

export default async function WidgetChooserPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale, slug } = await params
  const restaurant = await resolveRestaurantBySlug(slug)
  if (!restaurant) notFound()

  const book = restaurant.service_reservations_enabled
  const takeaway = restaurant.service_takeaway_enabled
  const localePrefix = locale === 'en' ? '/en' : ''

  if (book && !takeaway) redirect(`${localePrefix}/r/${restaurant.slug}/book${EMBED_QUERY}`)
  if (takeaway && !book) redirect(`${localePrefix}/r/${restaurant.slug}/order${EMBED_QUERY}`)
  if (!book && !takeaway) notFound()

  const t = await getTranslations({ locale, namespace: 'embed.chooser' })
  const name = restaurant.display_name ?? restaurant.legal_name ?? restaurant.slug

  return (
    <WidgetChooser
      name={name}
      bookHref={`/r/${restaurant.slug}/book${EMBED_QUERY}`}
      takeawayHref={`/r/${restaurant.slug}/order${EMBED_QUERY}`}
      text={{
        title: t('title'),
        bookTitle: t('bookTitle'),
        bookBody: t('bookBody'),
        takeawayTitle: t('takeawayTitle'),
        takeawayBody: t('takeawayBody'),
        poweredBy: t('poweredBy'),
      }}
    />
  )
}
