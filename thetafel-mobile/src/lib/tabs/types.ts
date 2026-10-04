// Types mirrored from `thetafel-website-main/lib/dashboard/queries/tabs.ts`.
// Only the list-scope shapes are modelled — TabDetailPayload (deep detail
// with orders + items) is unavailable via API and belongs to Phase 8.1.

export type OpenTab = {
  id: string;
  opened_at: string;
  total_cents: number;
  table_id: string;
  table_label: string | null;
  order_count: number;
  guest_count: number;
};

export type TabsTotals = {
  open_count: number;
  outstanding_cents: number;
  stale_count: number;
};

export type TabsPayload = {
  tabs: OpenTab[];
  totals: TabsTotals;
  now_iso: string;
};

export type TabFilterKey = 'all' | 'stale';

type Label = { nl: string; en: string };

export const TAB_FILTER_LABELS: Record<TabFilterKey, Label> = {
  all: { nl: 'Alle', en: 'All' },
  stale: { nl: 'Loopt lang', en: 'Stale (>4h)' },
};

// Server settlement enum from POST /tabs/[id]/close.
export type TabSettlement = 'paid_at_table' | 'written_off';
