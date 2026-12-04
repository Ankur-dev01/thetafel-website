// One place that turns any failure into a sentence staff can act on, in the
// current language (APP-12). Screens call `errorMessage(err, t, fallbackKey)`
// instead of showing `err.message`, which is English and often a raw code.
//
// Precedence: a known server code (or HTTP status) → the error kind → the
// screen's own fallback ("Kon reservering niet laden", …) → generic.
// "Offline" is only ever shown when the device really is offline: the API
// client asks NetInfo before classifying a failed fetch (api/client.ts).

import type { TafelApiErrorKind } from '@/api/client';

type Translate = (key: string, opts?: Record<string, unknown>) => string;

type ErrorLike = {
  kind?: TafelApiErrorKind | string;
  status?: number;
  code?: string | null;
};

/** Server error codes (both response shapes) → i18n keys. */
const CODE_KEYS: Record<string, string> = {
  // Connectivity, set by the client itself.
  offline: 'errors.offline',
  unreachable: 'errors.unreachable',
  aborted: 'errors.generic',
  // Auth / scope.
  not_authenticated: 'errors.session_expired',
  forbidden: 'errors.forbidden',
  not_permitted: 'errors.forbidden',
  owner_only: 'errors.forbidden',
  not_staff: 'errors.deactivated',
  restaurant_not_found: 'errors.deactivated',
  rate_limited: 'errors.rate_limited',
  not_found: 'errors.not_found',
  db_error: 'errors.server',
  internal_error: 'errors.server',
  upgrade_required: 'errors.upgrade_required',
  // Photos (menu item photo upload, APP-12).
  too_large: 'errors.photo_too_large',
  bad_mime: 'errors.photo_bad_type',
  mime_mismatch: 'errors.photo_bad_type',
  too_small: 'errors.photo_too_small',
  bad_aspect_ratio: 'errors.photo_bad_aspect',
  corrupt: 'errors.photo_corrupt',
  processing_failed: 'errors.photo_corrupt',
  upload_failed: 'errors.upload_failed',
  upload_missing: 'errors.upload_failed',
  upload_url_failed: 'errors.upload_failed',
  bad_path: 'errors.upload_failed',
  no_file: 'errors.upload_failed',
};

const STATUS_KEYS: Record<number, string> = {
  // Edge proxies answer these before our code runs, with an HTML body.
  413: 'errors.photo_too_large',
  415: 'errors.photo_bad_type',
};

const KIND_KEYS: Partial<Record<TafelApiErrorKind, string>> = {
  NETWORK: 'errors.offline',
  UNREACHABLE: 'errors.unreachable',
  UNAUTHENTICATED: 'errors.session_expired',
  FORBIDDEN: 'errors.forbidden',
  NOT_FOUND: 'errors.not_found',
  RATE_LIMITED: 'errors.rate_limited',
  SERVER: 'errors.server',
};

/** The i18n key for an error; pure, so it is unit-tested without i18n. */
export function errorKey(err: unknown, fallbackKey = 'errors.generic'): string {
  if (!err || typeof err !== 'object') return fallbackKey;
  const e = err as ErrorLike;
  if (e.code && CODE_KEYS[e.code]) return CODE_KEYS[e.code];
  if (typeof e.status === 'number' && STATUS_KEYS[e.status]) return STATUS_KEYS[e.status];
  const byKind = e.kind ? KIND_KEYS[e.kind as TafelApiErrorKind] : undefined;
  if (byKind) return byKind;
  // A rejected input with no screen-specific fallback: say so, not "something went wrong".
  if (fallbackKey === 'errors.generic' && (e.status === 400 || e.status === 422)) return 'errors.invalid';
  return fallbackKey;
}

export function errorMessage(err: unknown, t: Translate, fallbackKey = 'errors.generic'): string {
  return t(errorKey(err, fallbackKey));
}
