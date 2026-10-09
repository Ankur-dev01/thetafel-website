// `GET /api/dashboard/tables` (contract §5).
//
// Service staff + owner/manager (kitchen → 403). Returns every table with its
// zone + capacity + `open_tab_id` (null when free). No QR tokens — those live
// on `settings/floor` and are owner/manager-only.

import { apiRequest } from './client';

export type TableRow = {
  id: string;
  name: string;
  zone_id: string;
  zone_name: string;
  capacity: number;
  /** null when the table is free; otherwise the id of the open tab seated
   *  on it (link into the tabs flow). */
  open_tab_id: string | null;
};

export type TablesResponse = { tables: TableRow[] };

export function getTables(): Promise<TablesResponse> {
  return apiRequest<TablesResponse>('/api/dashboard/tables');
}
