// One booking by id, for the booking detail screen (APP-8).
//
// Before APP-8 the detail screen called useBookings() with no date, i.e. it
// loaded "today" and searched that list. Any booking on another day, and any
// booking at all once "today" was computed from the phone's timezone, showed
// "Booking not found". This hook loads the booking itself through
// GET /api/dashboard/bookings/{id} (restaurant-scoped on the server), so the
// screen works from the list, from Today and from a push tap alike.

import { useCallback, useEffect, useRef, useState } from 'react';
import { notifyDataChanged } from '@/lib/dataChanges';

import { TafelApiError } from '@/api';
import {
  attendBooking,
  cancelBooking,
  getBooking,
  markNoShow,
} from '@/api/bookings';
import type { DayBooking } from '@/lib/bookings/types';

import type { MutationResult } from './useBookings';

export type BookingDetailState = {
  booking: DayBooking | null;
  /** True once the server answered 404: deleted, other restaurant, or bad id. */
  notFound: boolean;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  refresh: () => Promise<void>;
  attend: (id: string) => Promise<MutationResult>;
  noShow: (id: string) => Promise<MutationResult>;
  cancel: (id: string, reason?: string) => Promise<MutationResult>;
};

function toApiError(err: unknown): TafelApiError {
  return err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0);
}

export function useBookingDetail(id: string | undefined): BookingDetailState {
  const [booking, setBooking] = useState<DayBooking | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const activeReq = useRef(0);
  const bookingRef = useRef<DayBooking | null>(null);
  useEffect(() => {
    bookingRef.current = booking;
  }, [booking]);

  const load = useCallback(
    async (isRefresh: boolean) => {
      if (!id) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const reqId = ++activeReq.current;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await getBooking(id);
        if (reqId !== activeReq.current) return;
        setBooking(res.booking);
        setNotFound(false);
      } catch (err) {
        if (reqId !== activeReq.current) return;
        const apiErr = toApiError(err);
        if (apiErr.kind === 'NOT_FOUND') {
          setBooking(null);
          setNotFound(true);
        } else if (apiErr.kind === 'NETWORK' && bookingRef.current) {
          // Keep what is on screen; the offline banner explains why.
        } else {
          setError(apiErr);
        }
      } finally {
        if (reqId === activeReq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [id],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false);
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  // Mutations hit the real endpoints; on success the booking is re-read so
  // the screen shows the server's state (never an optimistic guess).
  const wrap = useCallback(
    async (fn: () => Promise<void>): Promise<MutationResult> => {
      try {
        await fn();
      } catch (err) {
        return { ok: false, error: toApiError(err) };
      }
      await load(true);
      notifyDataChanged('bookings'); // Today + Bookings follow (APP-9)
      return { ok: true, data: undefined };
    },
    [load],
  );

  const attend = useCallback((bid: string) => wrap(() => attendBooking(bid)), [wrap]);
  const noShow = useCallback((bid: string) => wrap(() => markNoShow(bid)), [wrap]);
  const cancel = useCallback(
    (bid: string, reason?: string) => wrap(() => cancelBooking(bid, reason)),
    [wrap],
  );

  return { booking, notFound, loading, refreshing, error, refresh, attend, noShow, cancel };
}
