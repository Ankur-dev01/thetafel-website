/**
 * Safe post-sign-in return path (LAUNCH-6). The dashboard sends signed-out users to
 * /login?next=<page> (resolveDashboardContext); the mobile app opens website pages that way too
 * (Team, Business, Billing, Delete account…). Pure — unit-tested in tests/e2e/unit/safe-next.spec.ts.
 */

export const NEXT_MAX_LENGTH = 512

const SITE = 'https://www.thetafel.nl'
const CONTROL = /[\u0000-\u001f\u007f]/

/** Every progressively decoded form of `raw` (max 3 rounds), or null when decoding fails. */
function decodedForms(raw: string): string[] | null {
  const forms = [raw]
  let cur = raw
  for (let i = 0; i < 3; i++) {
    let next: string
    try {
      next = decodeURIComponent(cur)
    } catch {
      return null
    }
    if (next === cur) break
    forms.push(next)
    cur = next
  }
  return forms
}

function unsafeForm(s: string): boolean {
  return (
    !s.startsWith('/') || // relative / scheme ("https:", "javascript:") / bare host
    s.startsWith('//') || // protocol-relative: //evil.com
    s.startsWith('/\\') || // browsers treat /\evil.com like //evil.com
    s.includes('\\') ||
    CONTROL.test(s) ||
    /^\/*[a-z][a-z0-9+.-]*:/i.test(s) // a scheme hiding after slashes
  )
}

/**
 * The path, unchanged, when it is a safe same-site page; otherwise null.
 * Safe = starts with a single "/", no "//" or "/\" prefix, no backslashes, no scheme or control
 * characters in any decoded form, resolves to this site, not an API / build-asset path, ≤ 512 chars.
 * The locale prefix is left exactly as given (/en/... stays English, no prefix stays Dutch).
 */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > NEXT_MAX_LENGTH) return null

  const forms = decodedForms(raw)
  if (!forms || forms.some(unsafeForm)) return null

  let url: URL
  try {
    url = new URL(raw, SITE)
  } catch {
    return null
  }
  if (url.origin !== SITE) return null
  if (/^\/(api|_next)(\/|$)/.test(url.pathname)) return null

  return raw
}

/**
 * Where to go after sign-in. A must-go destination (onboarding not finished, account deactivated /
 * suspended / deleted, password still to set) always wins; `next` only replaces a DEFAULT destination.
 */
export function chooseSignInDestination(args: {
  destination: string
  isDefault: boolean
  next: unknown
}): string {
  if (!args.isDefault) return args.destination
  return safeNextPath(args.next) ?? args.destination
}
