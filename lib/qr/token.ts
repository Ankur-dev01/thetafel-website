import { randomBytes } from 'node:crypto'

/**
 * Table QR tokens: the `{token}` in the printed link `/q/{token}`.
 *
 * Onboarding (app/api/v1/restaurants/qr/generate) writes 22-character
 * base64url tokens. Tables added from the dashboard's floor plan used to get a
 * UUID (36 characters, with dashes) instead, which every QR page rejected, so
 * their codes sent guests to the home page. The pattern accepts both shapes,
 * so codes already printed from those tables keep working, and new tables get
 * the 22-character form.
 */
export const QR_TOKEN_RE = /^[A-Za-z0-9_-]{20,36}$/

export function makeQrToken(): string {
  return randomBytes(16).toString('base64url').slice(0, 22)
}

export function isQrToken(token: string | null | undefined): token is string {
  return typeof token === 'string' && QR_TOKEN_RE.test(token)
}

/** Base of printed QR links. Same rule as the onboarding generator. */
export function qrBaseUrl(): string {
  return process.env.QR_BASE_URL || 'https://thetafel.nl'
}

export function qrUrlFor(token: string): string {
  return `${qrBaseUrl()}/q/${token}`
}
