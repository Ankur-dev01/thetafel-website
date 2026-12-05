// lib/embed/client.ts
//
// Browser-only helpers for the embeddable journeys (booking, takeaway and the
// website-widget chooser) when they run inside an <iframe> on a restaurant's
// own website (`?embed=1`). Call these from event handlers only: they read
// `window`, so they must never run during server rendering.

/** True when this page was opened in embed mode (`?embed=1`). */
export function isEmbedMode(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('embed') === '1'
  } catch {
    return false
  }
}

/** True when this page sits inside a frame (any frame, any origin). */
export function isFramed(): boolean {
  try {
    return window.self !== window.top
  } catch {
    // Reading window.top across origins can throw in old browsers: framed.
    return true
  }
}

/**
 * Query-string tail that keeps embed mode across an internal navigation.
 * `joiner` is '?' when the target URL has no query yet, '&' when it has one.
 */
export function embedSuffix(joiner: '?' | '&'): string {
  if (!isEmbedMode()) return ''
  const via = new URLSearchParams(window.location.search).get('via')
  return `${joiner}embed=1${via === 'widget' ? '&via=widget' : ''}`
}

/** Tell the page around the frame (the Tafel widget script) something happened. No personal data. */
export function postToHost(message: { type: string; [key: string]: string | number | boolean }): void {
  if (!isFramed()) return
  try {
    window.parent.postMessage({ source: 'tafel', ...message }, '*')
  } catch {
    // ignore
  }
}
