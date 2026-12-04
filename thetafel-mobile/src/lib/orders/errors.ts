// Friendly text for a failed order or tab action (APP-9).
//
// Before APP-9 the app showed the server's raw code ("illegal_transition").
// Known codes map to `orders_errors.<code>` (NL + EN); anything else falls
// back by error kind, then to a generic message. Never shows raw codes.

type ApiErrorLike = { kind: string; code: string | null };

const KNOWN_CODES = new Set([
  'illegal_transition',
  'already_advanced',
  'already_closed',
  'already_terminal',
  'use_cancel_endpoint',
  'not_found',
  'rate_limited',
  'forbidden',
  'not_staff',
  'db_error',
]);

/** i18n key for the toast shown when an order/tab action fails. */
export function orderErrorKey(err: ApiErrorLike): string {
  if (err.code && KNOWN_CODES.has(err.code)) return `orders_errors.${err.code}`;
  switch (err.kind) {
    case 'NETWORK':
      return 'orders_errors.network';
    case 'UNAUTHENTICATED':
      return 'orders_errors.not_authenticated';
    case 'FORBIDDEN':
      return 'orders_errors.forbidden';
    case 'RATE_LIMITED':
      return 'orders_errors.rate_limited';
    case 'NOT_FOUND':
      return 'orders_errors.not_found';
    default:
      return 'orders_errors.unknown';
  }
}

/** The order on screen is out of date: refresh instead of only complaining. */
export function isStaleOrderError(err: ApiErrorLike): boolean {
  return err.code === 'already_advanced' || err.code === 'illegal_transition' || err.code === 'already_closed';
}
