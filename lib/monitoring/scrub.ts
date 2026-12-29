// lib/monitoring/scrub.ts
//
// PII scrubbing for everything sent to Sentry: `scrubEvent` for errors
// (`beforeSend`), `scrubSpan` for page-speed traces (`beforeSendSpan`).
// Pure and dependency-free so it is unit-tested.
//
// Rules:
//   * the whole `user` block is dropped
//   * any value stored under a sensitive key (email, phone, authorization,
//     cookie, password, token, …) becomes "[Filtered]", at any depth
//   * in every remaining string, anything that looks like an email address or a
//     phone number is replaced ("[email]" / "[phone]")
//   * URLs lose their query string and fragment (magic-link tokens, emails and
//     database filters live there), and long random path segments (order and
//     booking links) become "[token]"
// Event bodies, query strings and cookies are removed outright.

const SENSITIVE_KEY =
  /^(e-?mail|mail|phone|telephone|tel|mobile|authorization|proxy-authorization|cookie|set-cookie|password|passwd|secret|token|access_token|refresh_token|id_token|api[-_]?key|x-api-key|apikey|guest_?(name|email|phone)|full_?name|(x-(real|vercel-forwarded|forwarded)-?(for|ip)?|cf-connecting-ip|forwarded)|ip_address|client\.address|http\.client_ip|user\.(id|ip|ip_address|email|name|username)|(url|http)\.(query|fragment)|http\.(request|response)\.(header|body)\..+|http\.request\.body|db\.query\.parameter.*)$/i

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
// 9+ digits with optional separators / leading + — does not match dates (8 digits) or short ids.
// Not inside a longer letter/digit run, so release and trace ids (hex) stay intact.
const PHONE_RE = /(?<![A-Za-z0-9])(?:\+|00)?\d(?:[\s().-]?\d){8,}(?![A-Za-z0-9])/g
// "https://host/path?query#hash" or "/path?query": group 1 is the part we keep.
const URL_QUERY_RE = /((?:https?:\/\/|\/)[^\s?#"'<>]*)[?#][^\s"'<>]*/g
// A whole path segment of 20+ base64url characters with a capital in it. Slugs,
// UUIDs and hex ids have no capitals, so they are kept.
const PATH_TOKEN_RE = /\/(?=[a-z0-9_-]*[A-Z])[A-Za-z0-9_-]{20,}(?=[/\s"'<>]|$)/g

export function scrubString(input: string): string {
  return input
    .replace(URL_QUERY_RE, '$1')
    .replace(PATH_TOKEN_RE, '/[token]')
    .replace(EMAIL_RE, '[email]')
    .replace(PHONE_RE, '[phone]')
}

const MAX_DEPTH = 8

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === 'string') return scrubString(value)
  if (value === null || typeof value !== 'object') return value
  if (depth >= MAX_DEPTH) return '[truncated]'
  if (Array.isArray(value)) return value.map((v) => scrubValue(v, depth + 1))
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEY.test(k) ? '[Filtered]' : scrubValue(v, depth + 1)
  }
  return out
}

export function scrubEvent<T>(event: T): T {
  if (event === null || typeof event !== 'object') return event
  const scrubbed = scrubValue(event, 0) as Record<string, unknown>
  delete scrubbed.user
  const request = scrubbed.request
  if (request && typeof request === 'object') {
    const r = request as Record<string, unknown>
    delete r.cookies
    delete r.data
    delete r.query_string
  }
  return scrubbed as T
}

type SpanLike = { name: string; attributes: object; links?: { attributes?: object }[] }

/**
 * Scrubs one streamed trace span. Ids and timestamps are left alone so Sentry
 * can still stitch the trace together.
 */
export function scrubSpan<T extends SpanLike>(span: T): T {
  return {
    ...span,
    name: scrubString(span.name),
    attributes: scrubValue(span.attributes, 0),
    ...(span.links
      ? { links: span.links.map((l) => (l.attributes ? { ...l, attributes: scrubValue(l.attributes, 0) } : l)) }
      : {}),
  } as T
}
