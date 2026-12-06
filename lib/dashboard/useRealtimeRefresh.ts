'use client';

// lib/dashboard/useRealtimeRefresh.ts
//
// Live updates for the dashboard lists. Subscribes to Supabase Realtime
// row changes on the given tables for one restaurant and, on any change,
// fires requestDashboardRefresh() so every mounted usePolling re-fetches its
// payload at once. The payload routes stay the single source of truth (they
// compute next_status, counts, guest names, ...): Realtime only says "now".
//
// Before this, a status change made in the mobile app reached an open
// laptop only on the next 30s poll (15s late on average, up to 30s+).
//
// Security: the browser client carries the signed-in user's own session, so
// Realtime applies the same RLS SELECT policies as every dashboard read
// (orders_staff_select / tabs_staff_select / bookings_staff_select). Only
// the anon key is used here, never the service role.
//
// Returns `live`: true while the channel is subscribed. Callers poll less
// often while live and fall back to fast polling when it drops.

import { useEffect, useState } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { requestDashboardRefresh } from '@/lib/dashboard/liveRefresh';

export type RealtimeTable = 'orders' | 'tabs' | 'bookings';

// Several rows often change together (an order plus its tab); one refetch
// covers them all.
const DEBOUNCE_MS = 250;

export function useRealtimeRefresh(restaurantId: string | null | undefined, tables: RealtimeTable[]): boolean {
  const [live, setLive] = useState(false);
  const tablesKey = [...tables].sort().join(',');

  useEffect(() => {
    if (!restaurantId || !tablesKey) return;
    const supabase = createSupabaseBrowserClient();
    let debounce: number | null = null;
    let cancelled = false;
    let wasLive = false;

    const trigger = () => {
      if (debounce !== null) window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        debounce = null;
        requestDashboardRefresh();
      }, DEBOUNCE_MS);
    };

    let channel = supabase.channel(`dashboard-live:${restaurantId}:${tablesKey}`);
    for (const table of tablesKey.split(',')) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `restaurant_id=eq.${restaurantId}` },
        trigger,
      );
    }

    channel.subscribe((status) => {
      if (cancelled) return;
      if (status === 'SUBSCRIBED') {
        setLive(true);
        // Re-subscribed after a drop: catch up on anything missed meanwhile.
        if (wasLive) trigger();
        wasLive = true;
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        setLive(false);
      }
    });

    return () => {
      cancelled = true;
      if (debounce !== null) window.clearTimeout(debounce);
      setLive(false);
      void supabase.removeChannel(channel);
    };
  }, [restaurantId, tablesKey]);

  return live;
}
