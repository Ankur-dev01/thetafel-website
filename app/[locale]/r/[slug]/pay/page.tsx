// app/[locale]/r/[slug]/pay/page.tsx
//
// Payment handoff tab. Opened by the booking or takeaway journey when it runs
// inside a restaurant's website, so the payment happens in a normal tab and
// never inside the frame. See lib/embed/paymentHandoff.ts.

import type { Metadata } from 'next'
import { PaymentHandoff } from '@/components/consumer/PaymentHandoff'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function PaymentHandoffPage() {
  return <PaymentHandoff />
}
