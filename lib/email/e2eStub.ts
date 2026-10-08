// lib/email/e2eStub.ts
//
// Test-only escape hatch so Playwright can exercise code that sends email (the admin approve and
// reject flows) without a real send. Same gate as the Mollie and push stubs: active ONLY when
// E2E_MOLLIE_STUB === '1' AND VERCEL_ENV !== 'production' AND NODE_ENV !== 'production', and even
// then only for recipients no real person has: `…@e2e.thetafel.invalid`.
//
// sendConsumerEmail then skips Resend and writes an `email.sent` audit row with `stub: true`, the
// subject and the plain-text body, so a spec can assert on what WOULD have been sent.
//
// Fail closed: importing this module with the flag set in production throws.

if (process.env.E2E_MOLLIE_STUB === '1' && process.env.VERCEL_ENV === 'production') {
  throw new Error('E2E_MOLLIE_STUB=1 is set while VERCEL_ENV=production. The email test stub must never run in production.')
}

export function isE2EStubbedRecipient(to: string): boolean {
  return (
    process.env.E2E_MOLLIE_STUB === '1' &&
    process.env.VERCEL_ENV !== 'production' &&
    process.env.NODE_ENV !== 'production' &&
    to.trim().toLowerCase().endsWith('@e2e.thetafel.invalid')
  )
}
