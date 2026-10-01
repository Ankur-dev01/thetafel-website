// lib/mollie/e2eStub.ts
//
// Non-production escape hatch for the Playwright suites: payments whose
// provider id starts with `tr_e2estub_` never reach Mollie. Real Mollie ids
// are `tr_` + random chars and are never created with this prefix, and the
// hatch is disabled outright when NODE_ENV === 'production', so it cannot
// touch real money.
//   tr_e2estub_ok_*   → refund succeeds with a fake refund id
//   tr_e2estub_fail_* → refund fails (exercises the retryable error path)

export function isE2EStubPaymentId(id: string): boolean {
  return process.env.NODE_ENV !== 'production' && id.startsWith('tr_e2estub_');
}

export function e2eStubRefundResult(
  id: string,
): { ok: true; refundId: string } | { ok: false; reason: 'mollie_error'; message: string } {
  if (id.startsWith('tr_e2estub_fail_')) {
    return { ok: false, reason: 'mollie_error', message: 'e2e_stub_refund_failure' };
  }
  return { ok: true, refundId: `re_e2estub_${id.slice('tr_e2estub_'.length)}` };
}
