// PII scrubbing for everything the app's JavaScript sends to Sentry: errors
// (`beforeSend`) and performance traces (`beforeSendTransaction`).
// Same rules as the website's lib/monitoring/scrub.ts — keep them in step.
// Pure and dependency-free so it is unit-tested (scrub.test.mjs).
//
// Rules:
//   * the whole `user` block is dropped
//   * any value stored under a sensitive key (email, phone, authorization,
//     token, …) becomes "[Filtered]", at any depth
//   * in every remaining string, anything that looks like an email address or a
//     phone number is replaced ("[email]" / "[phone]")
//   * URLs lose their query string and fragment, and long random path segments
//     become "[token]"
//   * request bodies, query strings and cookies are removed outright

const SENSITIVE_KEY =
  /^(e-?mail|mail|phone|telephone|tel|mobile|authorization|proxy-authorization|cookie|set-cookie|password|passwd|secret|token|access_token|refresh_token|id_token|api[-_]?key|x-api-key|apikey|guest_?(name|email|phone)|full_?name|(x-(real|vercel-forwarded|forwarded)-?(for|ip)?|cf-connecting-ip|forwarded)|ip_address|client\.address|http\.client_ip|user\.(id|ip|ip_address|email|name|username)|(url|http)\.(query|fragment)|http\.(request|response)\.(header|body)\..+|http\.request\.body|db\.query\.parameter.*)$/i;

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// 9+ digits with optional separators / leading + — does not match dates (8 digits) or short ids.
// Not inside a longer letter/digit run, so release and trace ids (hex) stay intact.
const PHONE_RE = /(?<![A-Za-z0-9])(?:\+|00)?\d(?:[\s().-]?\d){8,}(?![A-Za-z0-9])/g;
// "https://host/path?query#hash" or "/path?query": group 1 is the part we keep.
const URL_QUERY_RE = /((?:https?:\/\/|\/)[^\s?#"'<>]*)[?#][^\s"'<>]*/g;
// A whole path segment of 20+ base64url characters with a capital in it. Slugs,
// UUIDs and hex ids have no capitals, so they are kept.
const PATH_TOKEN_RE = /\/(?=[a-z0-9_-]*[A-Z])[A-Za-z0-9_-]{20,}(?=[/\s"'<>]|$)/g;

export function scrubString(input: string): string {
  return input
    .replace(URL_QUERY_RE, '$1')
    .replace(PATH_TOKEN_RE, '/[token]')
    .replace(EMAIL_RE, '[email]')
    .replace(PHONE_RE, '[phone]');
}

const MAX_DEPTH = 8;

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === 'string') return scrubString(value);
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return '[truncated]';
  if (Array.isArray(value)) return value.map((v) => scrubValue(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEY.test(k) ? '[Filtered]' : scrubValue(v, depth + 1);
  }
  return out;
}

/**
 * Returns a scrubbed copy of a Sentry event (error or transaction).
 *
 * Two parts are passed through untouched:
 *   - `sdkProcessingMetadata`: never sent. It points at live SDK objects, and
 *     walking those would be slow enough to freeze a phone.
 *   - `debug_meta`: only the bundle's ids, needed to turn a crash into
 *     readable file names and line numbers.
 */
export function scrubEvent<T>(event: T): T {
  if (event === null || typeof event !== 'object') return event;
  const { sdkProcessingMetadata, debug_meta, user: _user, ...rest } = event as Record<string, unknown>;
  const scrubbed = scrubValue(rest, 0) as Record<string, unknown>;
  const request = scrubbed.request;
  if (request && typeof request === 'object') {
    const r = request as Record<string, unknown>;
    delete r.cookies;
    delete r.data;
    delete r.query_string;
  }
  if (sdkProcessingMetadata !== undefined) scrubbed.sdkProcessingMetadata = sdkProcessingMetadata;
  if (debug_meta !== undefined) scrubbed.debug_meta = debug_meta;
  return scrubbed as T;
}

/**
 * Everyday failures the app already shows to the user: no connection, server
 * unreachable, session expired. Reporting them would bury real bugs.
 */
export function isExpectedError(error: unknown): boolean {
  if (error === null || typeof error !== 'object') return false;
  const { name, kind } = error as { name?: unknown; kind?: unknown };
  if (name === 'AbortError' || name === 'AuthRetryableFetchError') return true;
  return (
    name === 'TafelApiError' && (kind === 'NETWORK' || kind === 'UNREACHABLE' || kind === 'UNAUTHENTICATED')
  );
}
