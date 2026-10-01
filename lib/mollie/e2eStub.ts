// lib/mollie/e2eStub.ts
//
// Non-production escape hatch for the Playwright suites so the money flows
// can be exercised without ever reaching Mollie. Disabled outright when
// NODE_ENV === 'production', and only triggered by values no real Mollie
// account can produce:
//
//   * a restaurant whose stored access token is exactly `e2e_stub_token`
//     (only the fixture restaurant is given this) → createConnectedPayment
//     returns a fake `tr_e2estub_*` payment whose "checkout" is the return URL.
//   * a payment id starting `tr_e2estub_`:
//       tr_e2estub_ok_*      paid;     refund succeeds
//       tr_e2estub_fail_*    paid;     refund FAILS (retryable error path)
//       tr_e2estub_abandon_* canceled (guest abandoned the checkout)

export const E2E_STUB_ACCESS_TOKEN = 'e2e_stub_token';

const PREFIX = 'tr_e2estub_';

export function isE2EStubToken(token: string | null | undefined): boolean {
  return process.env.NODE_ENV !== 'production' && token === E2E_STUB_ACCESS_TOKEN;
}

export function isE2EStubPaymentId(id: string): boolean {
  return process.env.NODE_ENV !== 'production' && id.startsWith(PREFIX);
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
