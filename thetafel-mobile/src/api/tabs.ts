// Typed wrappers for /api/dashboard/tabs/*.
// Contract mirrors the website routes exactly.

import { api } from './client';
import type { TabDetailPayload, TabsPayload } from '@/lib/tabs/types';

export function getTabs(): Promise<TabsPayload> {
  return api.get<TabsPayload>('/api/dashboard/tabs');
}

// One tab with its orders and items. Closed tabs are returned too.
export function getTabDetail(id: string): Promise<TabDetailPayload> {
  return api.get<TabDetailPayload>(`/api/dashboard/tabs/${encodeURIComponent(id)}`);
}

// Settle (paid at table). Body per website spec — settlement key only,
// no reason field required.
export function settleTab(id: string): Promise<void> {
  return api.post<void>(
    `/api/dashboard/tabs/${encodeURIComponent(id)}/close`,
    { settlement: 'paid_at_table' },
  );
}

// Write off. Reason REQUIRED (non-empty after trim, ≤ 500 chars — server
// returns `reason_required` on 400 otherwise).
export function writeOffTab(id: string, reason: string): Promise<void> {
  return api.post<void>(
    `/api/dashboard/tabs/${encodeURIComponent(id)}/close`,
    { settlement: 'written_off', reason: reason.trim() },
  );
}
