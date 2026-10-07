'use client'

import { useEffect } from 'react'
import { trackEvent, type AnalyticsEvent, type AnalyticsProps } from '@/lib/analytics/events'

/**
 * Fires one Plausible custom event when mounted. `dedupeKey` (a non-personal
 * key such as event + slug + a hash-free id) is remembered in sessionStorage so
 * a refresh of the same confirmation page does not count twice.
 */
export default function TrackEvent({
  name,
  props,
  dedupeKey,
}: {
  name: AnalyticsEvent
  props: AnalyticsProps
  dedupeKey: string
}) {
  useEffect(() => {
    const key = `tafel:evt:${name}:${dedupeKey}`
    try {
      if (window.sessionStorage.getItem(key)) return
      window.sessionStorage.setItem(key, '1')
    } catch {
      // storage blocked: fire anyway
    }
    trackEvent(name, props)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}
