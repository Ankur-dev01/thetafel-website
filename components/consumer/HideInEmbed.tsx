'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'

// Booking (entry + confirmation), the takeaway journey (menu, pickup time,
// details, and the no-payment confirmation) and the website-widget chooser.
// Same list as the framing exemption in lib/security/headers.ts.
const EMBED_PATH =
  /^(?:\/en)?\/r\/[^/]+\/(?:book(?:\/confirmed)?|widget|order(?:\/pickup|\/details|\/confirmed\/[^/]+)?)\/?$/

/**
 * True when the current request is part of an embeddable journey (see
 * EMBED_PATH above) in iframe-embed mode (`?embed=1`).
 *
 * Scoped to these two booking routes specifically rather than to
 * `embed=1` alone — `ConsumerSlugLayout` wraps every route under
 * `/r/[slug]/...` (menu, order, qr, bookings/manage, these two), and
 * chrome must stay visible on all of those even if someone appends
 * `?embed=1` to a URL that isn't part of the booking journey. Prefer
 * explicit enumeration over a broad `/book` prefix match — any new
 * booking sub-route added later must be listed here explicitly.
 *
 * Exported so both `HideInEmbed` (chrome) and `CookieBanner` (consent,
 * rendered globally in the root layout, not scoped by route on its
 * own) can share one definition instead of two copies that could
 * drift apart.
 */
export function isEmbedBookingPath(
  pathname: string | null | undefined,
  searchParams: URLSearchParams | null | undefined
): boolean {
  if (!pathname || searchParams?.get('embed') !== '1') return false
  return EMBED_PATH.test(pathname)
}

export default function HideInEmbed({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  if (isEmbedBookingPath(pathname, searchParams)) return null
  return <>{children}</>
}
