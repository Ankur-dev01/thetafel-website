// Table QR links hook.
//
// Thin selector over `useFloorSettings()` (which already fetches
// `/api/dashboard/settings/floor`) that filters to QR-enabled tables and
// derives a `publicUrl` for each. The short-link form `/q/<qr_token>` is
// the canonical URL printed on stickers; it 302s to
// `/r/<slug>/qr/<qr_token>?qr=1`.
//
// `qrToken` is null when the dashboard hasn't yet generated one for the
// table (QR enabled but never generated via the onboarding tool). The UI
// surfaces that honestly instead of fabricating a URL.

import { useMemo } from 'react';

import { PUBLIC_ORIGIN } from '@/hooks/useShare';
import { useFloorSettings } from '@/hooks/useDashboardSettings';
import type { FloorTable } from '@/api/settings';

export type TableQrLink = {
  tableId: string;
  label: string;
  zoneId: string;
  zoneName: string;
  seats: number;
  qrToken: string | null;
  publicUrl: string | null;
};

export type TableQrGroup = {
  zoneId: string;
  zoneName: string;
  tables: TableQrLink[];
};

export type UseTableQrLinks = {
  loading: boolean;
  error: unknown;
  refresh: () => Promise<void>;
  groups: TableQrGroup[];
  totalQrEnabled: number;
  totalWithToken: number;
};

function urlFor(qrToken: string | null): string | null {
  if (!qrToken) return null;
  return `${PUBLIC_ORIGIN}/q/${qrToken}`;
}

export function useTableQrLinks(): UseTableQrLinks {
  const floor = useFloorSettings();

  const { groups, totalQrEnabled, totalWithToken } = useMemo(() => {
    const data = floor.data;
    if (!data) {
      return { groups: [] as TableQrGroup[], totalQrEnabled: 0, totalWithToken: 0 };
    }
    const out: TableQrGroup[] = [];
    let enabled = 0;
    let withToken = 0;
    for (const zone of data.zones) {
      const tables = (data.tablesByZone[zone.id] ?? [])
        .filter((t: FloorTable) => t.isQrEnabled)
        .map((t: FloorTable) => {
          enabled += 1;
          if (t.qrToken) withToken += 1;
          const link: TableQrLink = {
            tableId: t.id,
            label: t.label,
            zoneId: zone.id,
            zoneName: zone.name,
            seats: t.seats,
            qrToken: t.qrToken,
            publicUrl: urlFor(t.qrToken),
          };
          return link;
        });
      if (tables.length > 0) {
        out.push({ zoneId: zone.id, zoneName: zone.name, tables });
      }
    }
    return { groups: out, totalQrEnabled: enabled, totalWithToken: withToken };
  }, [floor.data]);

  return {
    loading: floor.loading,
    error: floor.error,
    refresh: floor.refresh,
    groups,
    totalQrEnabled,
    totalWithToken,
  };
}
