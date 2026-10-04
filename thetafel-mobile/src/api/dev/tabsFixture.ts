// ⚠ DEV-ONLY FIXTURE — NOT PRODUCTION DATA.
//
// Follows the same rules as Today/Bookings/Orders fixtures:
//   - __DEV__ only.
//   - Used only when the live GET returns UNAUTHENTICATED.
//   - Mutations are NEVER stubbed — a 401 on settle/write-off surfaces
//     "Not connected to production yet." and does not touch the fixture.
//
// Contents: 3 open tabs — 1 stale (>4h), 1 recent, 1 medium. Obvious
// synthetic labels prefixed with `FIXTURE`.

import type { OpenTab, TabsPayload } from '@/lib/tabs/types';

function isoMinutesAgo(mins: number): string {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() - mins);
  return d.toISOString();
}

export function makeTabsFixture(): TabsPayload {
  const tabs: OpenTab[] = [
    {
      id: 'fx-tab-recent',
      opened_at: isoMinutesAgo(45),
      total_cents: 4820,
      table_id: 'fx-table-5',
      table_label: 'FIXTURE · 5',
      order_count: 2,
      guest_count: 2,
    },
    {
      id: 'fx-tab-medium',
      opened_at: isoMinutesAgo(150),
      total_cents: 9210,
      table_id: 'fx-table-3',
      table_label: 'FIXTURE · 3',
      order_count: 4,
      guest_count: 3,
    },
    {
      id: 'fx-tab-stale',
      opened_at: isoMinutesAgo(60 * 5 + 12), // > 4 h → counts as stale
      total_cents: 15630,
      table_id: 'fx-table-12',
      table_label: 'FIXTURE · 12',
      order_count: 6,
      guest_count: 4,
    },
  ];

  const totals = {
    open_count: tabs.length,
    outstanding_cents: tabs.reduce((sum, t) => sum + t.total_cents, 0),
    stale_count: 1,
  };

  return { tabs, totals, now_iso: new Date().toISOString() };
}
