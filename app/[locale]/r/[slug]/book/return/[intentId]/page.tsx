// app/[locale]/r/[slug]/book/return/[intentId]/page.tsx
//
// Where Mollie sends the guest back after the hosted checkout (the
// redirectUrl start-deposit hands Mollie). Never trusts the redirect: the
// client component polls the deposit-status endpoint (which re-checks Mollie)
// and only then submits the booking with the paid intent.

import { DepositReturn } from '@/components/consumer/booking/DepositReturn';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string; slug: string; intentId: string }>;
}

export default async function DepositReturnPage({ params }: PageProps) {
  const { slug, intentId } = await params;
  return <DepositReturn slug={slug} intentId={intentId} />;
}
