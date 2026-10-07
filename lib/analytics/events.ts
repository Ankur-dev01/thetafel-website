// Client-side Plausible custom events. Plausible itself only loads after the
// visitor accepts analytics cookies (components/consent/PlausibleLoader.tsx);
// without consent window.plausible is just a queue nobody reads, so nothing is sent.
//
// Props are deliberately limited to the restaurant slug and the order type.
// No personal data, no amounts, no references or tokens.

export type AnalyticsEvent = 'booking_created' | 'order_paid' | 'qr_scanned'

export type AnalyticsProps = {
  slug: string
  /** order_paid and qr_scanned only. */
  order_type?: 'takeaway' | 'qr'
}

type PlausibleFn = ((name: string, opts?: { props?: Record<string, string> }) => void) & {
  q?: unknown[]
}

export function trackEvent(name: AnalyticsEvent, props: AnalyticsProps): void {
  if (typeof window === 'undefined') return
  const w = window as unknown as { plausible?: PlausibleFn }
  // Standard Plausible queue stub, so events fired before the script loads are kept.
  w.plausible =
    w.plausible ||
    (function (...args: unknown[]) {
      ;(w.plausible!.q = w.plausible!.q || []).push(args)
    } as PlausibleFn)
  const clean: Record<string, string> = { slug: props.slug }
  if (props.order_type) clean.order_type = props.order_type
  w.plausible(name, { props: clean })
}
