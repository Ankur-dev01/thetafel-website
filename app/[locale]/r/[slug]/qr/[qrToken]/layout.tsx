import type { ReactNode } from 'react'
import { resolveTable } from '@/lib/qr/resolveTable'
import { CartProvider } from '@/lib/cart/CartContext'
import { PausedBanner } from '@/components/consumer/PausedBanner'
import { PlatformPausedBanner } from '@/components/consumer/PlatformPausedBanner'
import { getPlatformFlag } from '@/lib/platform/flags'
import { QrHeader } from '@/components/consumer/qr/QrHeader'
import { resolveBrandTokens } from '@/lib/consumer/brandTokens'
import { QR_TOKEN_RE } from '@/lib/qr/token'

const TOKEN_RE = QR_TOKEN_RE

/**
 * Wraps every page under /r/[slug]/qr/[qrToken]/... in a single CartProvider
 * instance. Next.js preserves a layout's component instance across
 * client-side navigation between sibling pages that share the same dynamic
 * params, so the cart survives moving from the menu to checkout to pay
 * instead of remounting (and losing in-memory state until the localStorage
 * rehydrate effect catches up) on every page.
 *
 * resolveTable is wrapped in React.cache, so this costs no extra Supabase
 * round-trip beyond what each page already does.
 */
export default async function QrTokenLayout({
  params,
  children,
}: {
  params: Promise<{ slug: string; qrToken: string }>
  children: ReactNode
}) {
  const { slug, qrToken } = await params

  if (!TOKEN_RE.test(qrToken)) {
    return <>{children}</>
  }

  const result = await resolveTable(slug, qrToken)
  if (result.status !== 'ok') {
    return <>{children}</>
  }

  const { restaurant, table } = result

  // Paused restaurants get the polite banner for the whole QR subtree
  // (landing, menu, checkout, pay) instead of a cart — ordering is blocked
  // at the doorman regardless, but there's no reason to let a guest build a
  // cart they can't submit.
  if (restaurant.paused_at !== null) {
    const brand = resolveBrandTokens(restaurant)
    const restaurantName = restaurant.display_name || restaurant.legal_name || ''
    return (
      <>
        <QrHeader restaurantName={restaurantName} brand={brand} tableLabel={table.label} />
        <PausedBanner />
      </>
    )
  }

  // Platform-wide ordering kill switch: no cart for the whole QR subtree.
  if (await getPlatformFlag('ordering_paused')) {
    const brand = resolveBrandTokens(restaurant)
    const restaurantName = restaurant.display_name || restaurant.legal_name || ''
    return (
      <>
        <QrHeader restaurantName={restaurantName} brand={brand} tableLabel={table.label} />
        <PlatformPausedBanner kind="ordering" />
      </>
    )
  }

  return (
    <CartProvider
      slug={slug}
      context="qr"
      restaurantId={restaurant.id}
      tableId={table.id}
      qrToken={table.qr_token}
    >
      {children}
    </CartProvider>
  )
}
