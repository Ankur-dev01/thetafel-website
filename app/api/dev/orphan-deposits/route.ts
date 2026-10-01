// app/api/dev/orphan-deposits/route.ts
//
// Dev-only trigger for the orphan-deposit sweep (the same function the
// booking-reminders cron runs), scoped to ONE restaurant so the Playwright
// suite can exercise it against the fixture restaurant. Always 404 in
// production.

import { NextResponse, type NextRequest } from 'next/server';
import { runOrphanDepositRefunds } from '@/lib/payments/orphanDeposits';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const env = process.env.VERCEL_ENV ?? process.env.NODE_ENV;
  if (env === 'production') return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const restaurantId = new URL(req.url).searchParams.get('restaurantId');
  if (!restaurantId) return NextResponse.json({ error: 'restaurantId_required' }, { status: 400 });

  const counts = await runOrphanDepositRefunds(new Date(), { restaurantId });
  return NextResponse.json({ ok: true, ...counts });
}
