'use client';

// lib/dashboard/actions/orderActions.ts
//
// Client wrapper around the D3.2 advance route + D3.3's cancel/refund
// routes.
//
// What happens on a click:
//   1. advance: the card/detail switch to the target status immediately
//      (OrderSyncContext, when OrdersClient provides it), with the button
//      showing a spinner. Cancel/refund are never optimistic: those dialogs
//      show their own pending state and only close once the server agreed.
//   2. POST to the route (server stays the authority).
//   3. On success: requestDashboardRefresh() re-polls the orders payload at
//      once (a light API call), and router.refresh() re-renders the server
//      props in the background (the open detail panel's data).
//   4. On failure: the optimistic status is dropped and the error shown.
//
// `pending` covers the network request only. It used to also cover
// router.refresh() — a full server re-render of the page — and the polled
// list ignored that refresh entirely, so the button sat on "…" and then
// showed the OLD step again until the next 30s poll (the "click Serve,
// nothing happens for 20–30 seconds" bug). All three actions share this one
// `pending` flag so a pending cancel/refund can't be interrupted by another
// action's click.

import { useTransition, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { OrderStatus } from '@/lib/orders/transitionOrderStatus';
import { requestDashboardRefresh } from '@/lib/dashboard/liveRefresh';
import { useOrderSync } from './orderSyncContext';

export type OrderActionResult = { ok: true } | { ok: false; code: string; message?: string };

export function useOrderActions(orderId: string) {
  const router = useRouter();
  const sync = useOrderSync();
  const [, startTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post(path: string, body: unknown, optimisticTo?: OrderStatus): Promise<OrderActionResult> {
    setError(null);
    setSubmitting(true);
    if (optimisticTo) sync?.begin(orderId, optimisticTo);
    try {
      let res: Response;
      try {
        res = await fetch(path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body ?? {}),
        });
      } catch {
        if (optimisticTo) sync?.fail(orderId);
        setError('network_error');
        return { ok: false, code: 'network_error' };
      }
      if (res.ok) {
        if (optimisticTo) sync?.succeed(orderId);
        requestDashboardRefresh();
        startTransition(() => {
          router.refresh();
        });
        return { ok: true };
      }
      if (optimisticTo) sync?.fail(orderId);
      const json = await res.json().catch(() => ({ error: 'unknown_error' }));
      const code = json.error ?? 'unknown_error';
      setError(code);
      // Someone else already moved it (e.g. the kitchen in the app): show
      // the real current state straight away.
      if (code === 'already_advanced' || code === 'illegal_transition') requestDashboardRefresh();
      return { ok: false, code, message: json.message };
    } finally {
      setSubmitting(false);
    }
  }

  async function advance(to: OrderStatus): Promise<OrderActionResult> {
    return post(`/api/dashboard/orders/${orderId}/advance`, { to }, to);
  }

  async function cancel(reason?: string): Promise<OrderActionResult> {
    return post(`/api/dashboard/orders/${orderId}/cancel`, { reason });
  }

  async function refund(reason?: string): Promise<OrderActionResult> {
    return post(`/api/dashboard/orders/${orderId}/refund`, { reason });
  }

  return { advance, cancel, refund, pending: submitting, error };
}
