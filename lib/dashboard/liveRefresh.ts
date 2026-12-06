'use client';

// lib/dashboard/liveRefresh.ts
//
// One window-level "something changed, re-poll now" signal for the
// dashboard's live lists (Orders, Tabs, Today). Fired by:
//   - the action hooks, right after the server confirmed a change made in
//     this browser (so the list never waits for the next 30s poll), and
//   - useRealtimeRefresh, when Supabase Realtime reports a change made
//     anywhere else (the mobile app, another laptop, a guest's QR order).
// Every mounted usePolling listens for it and fetches immediately.

export const DASHBOARD_REFRESH_EVENT = 'tafel:dashboard-refresh';

export function requestDashboardRefresh(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(DASHBOARD_REFRESH_EVENT));
}
