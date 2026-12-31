// Pure helpers ported from
// `thetafel-website-main/components/dashboard/tabs/TabsClient.tsx`
// (`isStale`, elapsed formatter, list stats).

import type { OpenTab, TabFilterKey } from './types';

const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;

export function isStale(tab: Pick<OpenTab, 'opened_at'>, now: Date = new Date()): boolean {
  return now.getTime() - new Date(tab.opened_at).getTime() > FOUR_HOURS_MS;
}

export function elapsedTabLabel(iso: string, now: Date = new Date(), language?: string): string {
  const opened = new Date(iso).getTime();
  if (Number.isNaN(opened)) return '—';
  const mins = Math.max(0, Math.floor((now.getTime() - opened) / 60_000));
  if (mins < 60) return `${mins} min open`;
  const hours = Math.floor(mins / 60);
  const rem = mins - hours * 60;
  const h = language?.startsWith('en') ? 'h' : 'u';
  if (rem === 0) return `${hours} ${h} open`;
  return `${hours} ${h} ${rem} min open`;
}

export function matchesTabFilter(
  tab: OpenTab,
  filter: TabFilterKey,
  now: Date = new Date(),
): boolean {
  if (filter === 'all') return true;
  if (filter === 'stale') return isStale(tab, now);
  return true;
}

export type TabsStats = {
  all: number;
  stale: number;
  outstandingCents: number;
};

export function computeTabsStats(tabs: OpenTab[], now: Date = new Date()): TabsStats {
  let stale = 0;
  let outstandingCents = 0;
  for (const t of tabs) {
    outstandingCents += t.total_cents;
    if (isStale(t, now)) stale += 1;
  }
  return { all: tabs.length, stale, outstandingCents };
}

// Derive an approximate "tables currently in service" list from the open-tab
// payload. Used ONLY on the Tables pane to give the operator something real
// while the runtime floor plan endpoint is deferred to Phase 8.1.
export type ApproxTableInService = {
  table_id: string;
  table_label: string | null;
  tab_ids: string[];
  total_cents: number;
  order_count: number;
  earliest_opened_at: string;
};

export function approximateTablesInService(tabs: OpenTab[]): ApproxTableInService[] {
  const byTable = new Map<string, ApproxTableInService>();
  for (const t of tabs) {
    const existing = byTable.get(t.table_id);
    if (existing) {
      existing.tab_ids.push(t.id);
      existing.total_cents += t.total_cents;
      existing.order_count += t.order_count;
      if (t.opened_at < existing.earliest_opened_at) {
        existing.earliest_opened_at = t.opened_at;
      }
    } else {
      byTable.set(t.table_id, {
        table_id: t.table_id,
        table_label: t.table_label,
        tab_ids: [t.id],
        total_cents: t.total_cents,
        order_count: t.order_count,
        earliest_opened_at: t.opened_at,
      });
    }
  }
  const list = Array.from(byTable.values());
  list.sort((a, b) => {
    const aLabel = a.table_label ?? '';
    const bLabel = b.table_label ?? '';
    return aLabel.localeCompare(bLabel, undefined, { numeric: true });
  });
  return list;
}
