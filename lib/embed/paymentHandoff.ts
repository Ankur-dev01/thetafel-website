// lib/embed/paymentHandoff.ts
//
// Payments never run inside a frame on a restaurant's website: bank and iDEAL
// pages often refuse to load in another site's frame, and a guest's banking
// app can't be opened from one. So when the booking or takeaway journey runs
// framed, the pay button opens a new Tafel tab (/r/[slug]/pay) and hands it
// what it needs:
//
//   1. On the click itself (so popup blockers allow it) the frame opens the
//      tab. That tab is a first-party Tafel page.
//   2. Once the server has the Mollie checkout URL, the frame hands it over by
//      postMessage, plus the booking-deposit draft, which the return page needs
//      and which can't travel any other way: storage inside the frame is kept
//      apart from storage in a normal tab.
//   3. The tab stores the draft, confirms, and goes on to Mollie. After paying,
//      Mollie returns the guest to the normal return page in that same tab.
//
// If the tab can't be opened (popup blocked) or doesn't answer, the caller
// falls back to the old behaviour: navigate inside the frame.

import { isFramed } from './client'

export const HANDOFF_READY = 'tafel:handoff-ready'
export const HANDOFF_DELIVER = 'tafel:handoff'
export const HANDOFF_ACK = 'tafel:handoff-ack'

/** sessionStorage entry the tab must write before leaving for Mollie. */
export type HandoffStash = { key: string; value: string }

export type HandoffPayload = { next: string; stash?: HandoffStash }

const DELIVERY_TIMEOUT_MS = 15_000

/**
 * Opens the payment tab when the page is framed. Must be called synchronously
 * inside the click handler. Returns null when not framed or when the browser
 * blocked the new tab.
 */
export function openPaymentTab(localePath: string, slug: string): Window | null {
  if (!isFramed()) return null
  try {
    return window.open(`${localePath}/r/${encodeURIComponent(slug)}/pay`, '_blank')
  } catch {
    return null
  }
}

/** Hands the checkout URL (and optional stash) to the tab. Resolves true once the tab confirmed. */
export function deliverToPaymentTab(tab: Window, payload: HandoffPayload): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false
    const finish = (ok: boolean) => {
      if (done) return
      done = true
      window.removeEventListener('message', onMessage)
      window.clearTimeout(timer)
      window.clearInterval(closedPoll)
      resolve(ok)
    }
    const onMessage = (event: MessageEvent) => {
      if (event.source !== tab || event.origin !== window.location.origin) return
      const data = event.data as { type?: unknown } | null
      if (!data || typeof data !== 'object') return
      if (data.type === HANDOFF_READY) {
        tab.postMessage({ type: HANDOFF_DELIVER, ...payload }, window.location.origin)
      } else if (data.type === HANDOFF_ACK) {
        finish(true)
      }
    }
    window.addEventListener('message', onMessage)
    const timer = window.setTimeout(() => finish(false), DELIVERY_TIMEOUT_MS)
    const closedPoll = window.setInterval(() => {
      if (tab.closed) finish(false)
    }, 500)
  })
}

/** Closes a tab we opened but no longer need (error, or a flow without payment). */
export function closePaymentTab(tab: Window | null): void {
  try {
    tab?.close()
  } catch {
    // ignore
  }
}

/** Where the tab may send the guest: Mollie's checkout, or a page on this site. */
export function isAllowedHandoffTarget(next: string, ownOrigin: string): boolean {
  try {
    const url = new URL(next, ownOrigin)
    if (url.origin === ownOrigin) return true
    return url.protocol === 'https:' && (url.hostname === 'mollie.com' || url.hostname.endsWith('.mollie.com'))
  } catch {
    return false
  }
}
