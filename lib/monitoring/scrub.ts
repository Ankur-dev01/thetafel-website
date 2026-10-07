// lib/monitoring/scrub.ts
//
// PII scrubbing for error reports (used by the Sentry client/server/edge
// configs as `beforeSend`). Pure and dependency-free so it is unit-tested.
//
// Rules:
//   * the whole `user` block is dropped
//   * any value stored under a sensitive key (email, phone, authorization,
//     cookie, password, token, …) becomes "[Filtered]", at any depth
//   * in every remaining string, anything that looks like an email address or a
//     phone number is replaced ("[email]" / "[phone]")
// Event bodies, query strings and cookies are removed outright.

const SENSITIVE_KEY =
  /^(e-?mail|mail|phone|telephone|tel|mobile|authorization|proxy-authorization|cookie|set-cookie|password|passwd|secret|token|access_token|refresh_token|id_token|api[-_]?key|x-api-key|apikey|guest_?(name|email|phone)|full_?name)$/i

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
// 9+ digits with optional separators / leading + — does not match dates (8 digits) or short ids.
const PHONE_RE = /(?:\+|00)?\d(?:[\s().-]?\d){8,}/g

export function scrubString(input: string): string {
  return input.replace(EMAIL_RE, '[email]').replace(PHONE_RE, '[phone]')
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
