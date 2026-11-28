// GET+POST hooks for the five dashboard settings routes exposed by
// Phase 12.2 (backend commit ea8e97d). Each hook mirrors the same shape:
//
//   const { data, loading, error, refreshing, refresh, save, saving,
//           saveError, saveErrorCode } = useXxxSettings();
//
// - `data` is the initial-data shape from the backend query.
// - `save(payload)` calls the POST once and returns a MutationResult; on
//   success the hook re-fetches so the caller sees the just-written state.
// - Mutations are never optimistic — success is only reported on real HTTP
//   200.  On failure, `saveError` carries the TafelApiError and
//   `saveErrorCode` carries the backend's response `code` (or `error`) when
//   the server sent one, so callers can render code-specific inline copy.
//
// See ../api/settings.ts for the endpoint bindings and payload types.

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  getBookingSettings,
  getFloorSettings,
  getHoursSettings,
  getOrderingSettings,
  getQrSettings,
  saveBookingSettings,
  saveFloorSettings,
  saveHoursSettings,
  saveOrderingSettings,
  saveQrSettings,
  type BookingRulesInitialData,
  type BookingRulesPayload,
  type FloorPlanInitialData,
  type FloorSavePayload,
  type FloorSaveResult,
  type HoursEditorInitialData,
  type HoursSavePayload,
  type OrderingInitialData,
  type OrderingPayload,
  type QrSettingsInitialData,
  type QrSettingsPayload,
} from '@/api/settings';
import { TafelApiError } from '@/api/client';

export type SaveResult<T = { ok: true }> =
  | { ok: true; data: T }
  | { ok: false; error: TafelApiError; code: string | null };

type SettingsHookState<Data, Payload, Result> = {
  data: Data | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  saving: boolean;
  saveError: TafelApiError | null;
  saveErrorCode: string | null;
  refresh: () => Promise<void>;
  save: (payload: Payload) => Promise<SaveResult<Result>>;
};

function extractServerCode(err: TafelApiError): string | null {
  // The backend sometimes uses `code` (booking/ordering/qr) and sometimes
  // `error` (floor/hours) as the discriminator string. Both live on the
  // parsed body which our client stashes on the error under the top-level
  // `.message` OR inside `.details` — we've already surfaced `error` as
  // `.message` in the client. Prefer explicit body fields when present.
  const details = err.details as { code?: unknown; error?: unknown } | undefined;
  if (details && typeof details === 'object') {
    if (typeof details.code === 'string') return details.code;
    if (typeof details.error === 'string') return details.error;
  }
  return null;
}

function useSettingsHook<Data, Payload, Result>(
  fetchFn: () => Promise<Data>,
  saveFn: (payload: Payload) => Promise<Result>,
): SettingsHookState<Data, Payload, Result> {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<TafelApiError | null>(null);
  const [saveErrorCode, setSaveErrorCode] = useState<string | null>(null);

  const dataRef = useRef<Data | null>(null);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const load = useCallback(
    async (isRefresh: boolean) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const payload = await fetchFn();
        setData(payload);
      } catch (err) {
        const apiErr =
          err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0);
        if (apiErr.kind === 'NETWORK' && dataRef.current) {
          // Offline / transient — keep prior data on screen; the global
          // OfflineBanner already explains it. No duplicate error card.
        } else {
          setError(apiErr);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchFn],
  );

  // Fire the initial fetch on mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(false);
  }, [load]);

  const refresh = useCallback(async () => {
    await load(true);
  }, [load]);

  const save = useCallback(
    async (payload: Payload): Promise<SaveResult<Result>> => {
      setSaving(true);
      setSaveError(null);
      setSaveErrorCode(null);
      try {
        const result = await saveFn(payload);
        // Re-fetch so the caller sees the just-persisted state and the
        // dirty check resets against real server truth, not the optimistic
        // submission.
        await load(true);
        return { ok: true, data: result };
      } catch (err) {
        const apiErr =
          err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0);
        const code = extractServerCode(apiErr);
        setSaveError(apiErr);
        setSaveErrorCode(code);
        return { ok: false, error: apiErr, code };
      } finally {
        setSaving(false);
      }
    },
    [saveFn, load],
  );

  return {
    data,
    loading,
    refreshing,
    error,
    saving,
    saveError,
    saveErrorCode,
    refresh,
    save,
  };
}

export function useBookingSettings() {
  return useSettingsHook<BookingRulesInitialData, BookingRulesPayload, { ok: true }>(
    getBookingSettings,
    saveBookingSettings,
  );
}

export function useFloorSettings() {
  return useSettingsHook<FloorPlanInitialData, FloorSavePayload, FloorSaveResult>(
    getFloorSettings,
    saveFloorSettings,
  );
}

export function useHoursSettings() {
  return useSettingsHook<HoursEditorInitialData, HoursSavePayload, { ok: true }>(
    getHoursSettings,
    saveHoursSettings,
  );
}

export function useOrderingSettings() {
  return useSettingsHook<OrderingInitialData, OrderingPayload, { ok: true }>(
    getOrderingSettings,
    saveOrderingSettings,
  );
}

export function useQrSettings() {
  return useSettingsHook<QrSettingsInitialData, QrSettingsPayload, { ok: true }>(
    getQrSettings,
    saveQrSettings,
  );
}
