import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { redirect, toAppLocale } from '@/i18n/routing'
import { resolveTable } from '@/lib/qr/resolveTable'
import { QrHeader } from '@/components/consumer/qr/QrHeader'
import { QrWelcome } from '@/components/consumer/qr/QrWelcome'
import { buildRestaurantMetadata } from '@/lib/consumer/metadata'
import { auditLog } from '@/lib/consumer/audit'
import { resolveBrandTokens } from '@/lib/consumer/brandTokens'
import { QR_TOKEN_RE } from '@/lib/qr/token'

export const revalidate = 60

const TOKEN_RE = QR_TOKEN_RE

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string; qrToken: string }>
}): Promise<Metadata> {
  const { locale, slug, qrToken } = await params

  if (!TOKEN_RE.test(qrToken)) {
    return buildRestaurantMetadata({
      restaurant: null,
      locale: locale as 'nl' | 'en',
      slug,
      intent: 'qr',
    })
  }

  const result = await resolveTable(slug, qrToken)

  return buildRestaurantMetadata({
    restaurant: result.status === 'ok' ? result.restaurant : null,
    locale: locale as 'nl' | 'en',
    slug,
    intent: 'qr',
    tableLabel: result.status === 'ok' ? result.table.label : undefined,
  })
}

/**
 * Canonical QR landing page (Q0). Reached via the /q/{token} short-URL
 * redirect, or directly if a guest bookmarks/shares the branded link.
 */
export default async function QrLandingPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string; qrToken: string }>
}) {
  const { locale: rawLocale, slug, qrToken } = await params
  const locale = toAppLocale(rawLocale)

  if (!TOKEN_RE.test(qrToken)) notFound()

  const result = await resolveTable(slug, qrToken)

  switch (result.status) {
    case 'restaurant_not_found':
      notFound()
    case 'qr_disabled_restaurant':
      redirect({ href: `/r/${slug}`, locale })
    case 'qr_disabled_table':
    case 'unknown_table':
      return <QrWelcome mode="unknown_table" restaurant={null} table={null} />
    case 'ok': {
      const { restaurant, table } = result

      try {
        await auditLog({
          restaurantId: restaurant.id,
          eventType: 'qr.session_started',
          eventData: { table_id: table.id, qr_token: table.qr_token },
          actorType: 'guest',
        })
      } catch (err) {
        console.error('[QrLandingPage] audit log failed', err)
      }

      const brand = resolveBrandTokens(restaurant)
      const restaurantName = restaurant.display_name || restaurant.legal_name || ''

      return (
        <>
          <QrHeader restaurantName={restaurantName} brand={brand} tableLabel={table.label} />
          <QrWelcome mode="welcome" restaurant={restaurant} table={table} />
        </>
      )
    }
  }
}
