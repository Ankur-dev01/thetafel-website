// Guest detail hook with note save + VIP toggle. Mirrors the website:
//   GET  /api/dashboard/guests/:id           (Plus+)
//   POST /api/dashboard/guests/:id/note      (Plus+, owner/manager)
//   POST /api/dashboard/guests/:id/vip       (Premium, owner/manager)
//
// Mutations are optimistic-free: we refetch after a successful write so the
// server-shaped detail (noteUpdatedAt, masked vip for non-Premium) stays the
// source of truth. UNAUTHENTICATED/FORBIDDEN/UPGRADE_REQUIRED surface as
// TafelApiError kinds to the caller.

import { useCallback, useEffect, useRef, useState } from 'react';

import { TafelApiError } from '@/api';
import { notifyDataChanged } from '@/lib/dataChanges';
import { dropScreen, readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';
import {
  getGuestDetail,
  setGuestNote,
  setGuestVip,
  type GuestDetail,
} from '@/api/guests';

export type MutationResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: TafelApiError };

export type GuestDetailState = {
  data: GuestDetail | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  savingNote: boolean;
  togglingVip: boolean;
  refresh: () => Promise<void>;
  saveNote: (note: string) => Promise<MutationResult<string | null>>;
  toggleVip: (next: boolean) => Promise<MutationResult<boolean>>;
};

export function useGuestDetail(id: string | undefined): GuestDetailState {
  // Opened before: show that at once; the load below refreshes it silently.
  const [cached] = useState(() => readScreen<GuestDetail>(id ? screenKeys.guest(id) : null));
  const [data, setData] = useState<GuestDetail | null>(cached?.data ?? null);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [togglingVip, setTogglingVip] = useState(false);
  const activeReq = useRef(0);

  const load = useCallback(
    async (isRefresh: boolean, silent = false) => {
      if (!id) {
        setLoading(false);
        return;
      }
      const reqId = ++activeReq.current;
      if (silent) setLoading(false);
      else if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const startedIn = screenGeneration();
        const res = await getGuestDetail(id);
        if (reqId !== activeReq.current) return;
        writeScreen(screenKeys.guest(id), res.guest, startedIn);
        setData(res.guest);
      } catch (err) {
        if (reqId !== activeReq.current) return;
        const apiErr =
          err instanceof TafelApiError
            ? err
            : new TafelApiError('UNKNOWN', String(err), 0);
        if (apiErr.kind === 'NOT_FOUND') dropScreen(screenKeys.guest(id));
        // A failed silent refresh keeps the copy on screen; pull down to retry.
        else if (silent) return;
        setError(apiErr);
      } finally {
        if (reqId === activeReq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [id],
  );

  // Fire the initial fetch on mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false, cached !== null);
  }, [load, cached]);

  const refresh = useCallback(async () => {
    await load(true);
  }, [load]);

  const saveNote = useCallback(
    async (note: string): Promise<MutationResult<string | null>> => {
      if (!id) {
        return {
          ok: false,
          error: new TafelApiError('NOT_FOUND', 'Guest id missing.', 404),
        };
      }
      setSavingNote(true);
      dropScreen(screenKeys.guest(id)); // the copy has the old note
      try {
        const res = await setGuestNote(id, note);
        // Server returns {note, updatedAt}; patch the current detail so the
        // UI shows the new timestamp without a full refetch round-trip.
        setData((prev) =>
          prev ? { ...prev, note: res.note, noteUpdatedAt: res.updatedAt } : prev,
        );
        notifyDataChanged('guests'); // the guest list follows
        return { ok: true, data: res.note };
      } catch (err) {
        const apiErr =
          err instanceof TafelApiError
            ? err
            : new TafelApiError('UNKNOWN', String(err), 0);
        return { ok: false, error: apiErr };
      } finally {
        setSavingNote(false);
      }
    },
    [id],
  );

  const toggleVip = useCallback(
    async (next: boolean): Promise<MutationResult<boolean>> => {
      if (!id) {
        return {
          ok: false,
          error: new TafelApiError('NOT_FOUND', 'Guest id missing.', 404),
        };
      }
      setTogglingVip(true);
      dropScreen(screenKeys.guest(id));
      try {
        const res = await setGuestVip(id, next);
        setData((prev) => (prev ? { ...prev, vip: res.vip } : prev));
        notifyDataChanged('guests'); // the guest list follows
        return { ok: true, data: res.vip };
      } catch (err) {
        const apiErr =
          err instanceof TafelApiError
            ? err
            : new TafelApiError('UNKNOWN', String(err), 0);
        return { ok: false, error: apiErr };
      } finally {
        setTogglingVip(false);
      }
    },
    [id],
  );

  return {
    data,
    loading,
    refreshing,
    error,
    savingNote,
    togglingVip,
    refresh,
    saveNote,
    toggleVip,
  };
}
