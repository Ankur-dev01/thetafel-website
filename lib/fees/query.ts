// lib/fees/query.ts — reads the platform_fees ledger for one restaurant and month.

import 'server-only';
import type { createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { monthRange, rowTouchesMonth, summariseFees, type FeeRow, type FeeTotals } from './summary';

type Admin = Awaited<ReturnType<typeof createSupabaseServerClientAdmin>>;

export type MonthFeeRow = FeeRow & { order_ref: string | null };

export type MonthFees = { rows: MonthFeeRow[]; totals: FeeTotals };

const COLS = 'id, order_id, base_cents, total_fee_cents, reversed_cents, status, created_at, collected_at, reversed_at';

export async function loadMonthFees(admin: Admin, restaurantId: string, month: string): Promise<MonthFees> {
  const r = monthRange(month);
  // platform_fees is not in the generated types.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = admin as any;
  const [collected, credited] = await Promise.all([
    db.from('platform_fees').select(COLS).eq('restaurant_id', restaurantId).gte('collected_at', r.startIso).lt('collected_at', r.endIso),
    db.from('platform_fees').select(COLS).eq('restaurant_id', restaurantId).gte('reversed_at', r.startIso).lt('reversed_at', r.endIso),
  ]);
  const byId = new Map<string, FeeRow>();
  for (const row of [...(collected.data ?? []), ...(credited.data ?? [])] as FeeRow[]) byId.set(row.id, row);
  const rows = [...byId.values()].filter((row) => rowTouchesMonth(row, r));

  const orderIds = [...new Set(rows.map((x) => x.order_id).filter((x): x is string => !!x))];
  const refs = new Map<string, string>();
  if (orderIds.length > 0) {
    const { data } = await admin.from('orders').select('id, order_ref').in('id', orderIds);
    for (const o of data ?? []) refs.set(o.id as string, o.order_ref as string);
  }
  const withRefs: MonthFeeRow[] = rows
    .map((x) => ({ ...x, order_ref: x.order_id ? (refs.get(x.order_id) ?? null) : null }))
    .sort((a, b) => ((a.collected_at ?? a.created_at) < (b.collected_at ?? b.created_at) ? 1 : -1));
  return { rows: withRefs, totals: summariseFees(rows, r) };
}
