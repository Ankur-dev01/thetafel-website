// Payments settings hook — reads live Mollie status via
// GET /api/v1/restaurants/mollie/status (owner-only route; see
// src/api/settings.ts for the backend note). No dev fixture: unlike Today
// or Share, a failure here should surface honestly rather than mask a
// deploy gap, since Payments is a low-traffic settings screen, not a
// polled operational surface.

import { useCallback, useEffect, useState } from 'react';

import { getMollieStatus, TafelApiError, type MollieStatusResponse } from '@/api';

export type MollieStatusState = {
  data: MollieStatusResponse | null;
  loading: boolean;
  error: TafelApiError | null;
  refresh: () => Promise<void>;
};

export function useMollieStatus(): MollieStatusState {
  const [data, setData] = useState<MollieStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<TafelApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getMollieStatus();
      setData(res);
    } catch (err) {
      setError(
        err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Fire the initial fetch on mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return { data, loading, error, refresh: load };
}
