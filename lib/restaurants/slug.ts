// Pure slug rules for the public restaurant link /r/<slug>. No DB, safe on the
// client (the Business settings form uses it for the live preview). The
// database-aware parts (collisions, assigning, history) live in assignSlug.ts.

export const SLUG_MIN = 3
export const SLUG_MAX = 60

/** The owner may change the slug once per this many days. */
export const SLUG_CHANGE_COOLDOWN_DAYS = 30

/**
 * Words that must never be a restaurant slug: top-level routes, locale
 * prefixes, infrastructure and anything that could be mistaken for the platform.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'dashboard', 'api', 'en', 'nl', 'r', 'q', 'admin', 'login', 'logout', 'www',
  'auth', 'onboarding', 'staff', 'verify-email', 'signup', 'register', 'book',
  'order', 'qr', 'menu', 'pay', 'checkout', 'privacybeleid', 'privacy',
  'algemene-voorwaarden', 'verwerkersovereenkomst', 'terms', 'cookies',
  'sitemap', 'robots', 'health', 'cron', 'webhooks', 'static', 'public', 'app',
  'assets', 'support', 'help', 'hello', 'contact', 'pricing', 'prijzen',
  'thetafel', 'the-tafel', 'tafel', 'mollie', 'supabase', 'vercel', 'null',
  'undefined', 'draft', 'test', 'new', 'edit', 'settings',
])

const CHAR_MAP: Record<string, string> = {
  ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ł: 'l', ı: 'i',
}

/** Lowercase, accents removed (é → e), only a-z 0-9 and single hyphens, no edge hyphens. */
export function slugify(input: string): string {
  const mapped = input
    .toLowerCase()
    .replace(/[ßæœøđðþłı]/g, (c) => CHAR_MAP[c] ?? c)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  return mapped
    .replace(/&/g, ' en ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Dutch legal forms add noise to a link ("babbels-v-o-f"): drop them from the name.
const LEGAL_FORM_RE = /(^|[\s,(])(v\.?\s?o\.?\s?f\.?|b\.?\s?v\.?|c\.?\s?v\.?|n\.?\s?v\.?|vof|maatschap)(?=$|[\s,)])/gi

function stripLegalForm(name: string): string {
  return name.replace(LEGAL_FORM_RE, ' ').replace(/\s+/g, ' ').trim()
}

/** Cut to `max` characters on a hyphen boundary when that does not lose most of the text. */
function truncateSlug(slug: string, max: number): string {
  if (slug.length <= max) return slug
  const cut = slug.slice(0, max)
  const lastHyphen = cut.lastIndexOf('-')
  const result = lastHyphen >= Math.floor(max / 2) ? cut.slice(0, lastHyphen) : cut
  return result.replace(/-+$/g, '')
}

/**
 * The readable base for a restaurant: display name + city, e.g. `ots-eindhoven`.
 * The city is skipped when the name already contains it. Returns '' when there is
 * nothing usable (the caller then keeps the current slug).
 */
export function buildSlugBase(displayName: string | null | undefined, city: string | null | undefined, maxLength = SLUG_MAX): string {
  const nameSlug = slugify(stripLegalForm(displayName ?? ''))
  const citySlug = slugify(city ?? '')
  if (!nameSlug) return ''
  const nameHasCity = citySlug !== '' && `-${nameSlug}-`.includes(`-${citySlug}-`)
  const joined = citySlug && !nameHasCity ? `${nameSlug}-${citySlug}` : nameSlug
  return truncateSlug(joined, maxLength)
}

/** Candidate `n` for a base: `base`, `base-2`, `base-3` …, always ≤ SLUG_MAX. */
export function slugCandidate(base: string, n: number): string {
  if (n <= 1) return base
  const suffix = `-${n}`
  return `${truncateSlug(base, SLUG_MAX - suffix.length)}${suffix}`
}

export type SlugProblem = 'too_short' | 'too_long' | 'invalid_chars' | 'reserved' | 'draft_prefix'

/** Shape checks only (not availability). `null` means the slug is acceptable. */
export function slugProblem(slug: string): SlugProblem | null {
  if (slug.length < SLUG_MIN) return 'too_short'
  if (slug.length > SLUG_MAX) return 'too_long'
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return 'invalid_chars'
  if (RESERVED_SLUGS.has(slug)) return 'reserved'
  if (slug.startsWith('draft-')) return 'draft_prefix'
  return null
}

export function isDraftSlug(slug: string): boolean {
  return slug.startsWith('draft-')
}
