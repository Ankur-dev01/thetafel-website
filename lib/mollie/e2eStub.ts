// lib/mollie/e2eStub.ts
//
// Test-only escape hatch so the Playwright suites can exercise the money flows
// without ever reaching Mollie.
//
// It is active ONLY when ALL of these hold:
//   * E2E_MOLLIE_STUB === '1'   (set in .env.local on a developer machine only —
//                                never in Vercel / any hosted environment)
//   * VERCEL_ENV !== 'production'
//   * NODE_ENV !== 'production'
// and, even then, only for values no real Mollie account can produce:
//   * a restaurant whose stored access token is exactly `e2e_stub_token`
//     -> createConnectedPayment returns a fake `tr_e2estub_*` payment whose
//        "checkout" is the return URL.
//   * a payment id starting `tr_e2estub_`:
//       tr_e2estub_ok_*      paid;     refund succeeds
//       tr_e2estub_fail_*    paid;     refund FAILS (retryable error path)
//       tr_e2estub_abandon_* canceled (guest abandoned the checkout)
//
// Fail closed: if the flag is somehow set while VERCEL_ENV === 'production',
// importing this module throws, so the app refuses to run rather than silently
// carrying a payment stub in production.

if (process.env.E2E_MOLLIE_STUB === '1' && process.env.VERCEL_ENV === 'production') {
  throw new Error(
    'E2E_MOLLIE_STUB=1 is set while VERCEL_ENV=production. The Mollie test stub must never run in production — unset E2E_MOLLIE_STUB.',
  );
}

export const E2E_STUB_ACCESS_TOKEN = 'e2e_stub_token';

const PREFIX = 'tr_e2estub_';

function stubEnabled(): boolean {
  return (
    process.env.E2E_MOLLIE_STUB === '1' &&
    process.env.VERCEL_ENV !== 'production' &&
    process.env.NODE_ENV !== 'production'
  );
}

export function isE2EStubToken(token: string | null | undefined): boolean {
  return stubEnabled() && token === E2E_STUB_ACCESS_TOKEN;
}

export function isE2EStubPaymentId(id: string): boolean {
  return stubEnabled() && id.startsWith(PREFIX);
}

export function e2eStubPaymentStatus(id: string): 'paid' | 'canceled' | 'open' {
  if (id.startsWith(`${PREFIX}ok_`) || id.startsWith(`${PREFIX}fail_`)) return 'paid';
  if (id.startsWith(`${PREFIX}abandon_`)) return 'canceled';
  return 'open';
}

export function e2eStubRefundResult(
  id: string,
): { ok: true; refundId: string } | { ok: false; reason: 'mollie_error'; message: string } {
  if (id.startsWith(`${PREFIX}fail_`)) {
    return { ok: false, reason: 'mollie_error', message: 'e2e_stub_refund_failure' };
  }
  return { ok: true, refundId: `re_e2estub_${id.slice(PREFIX.length)}` };
}
