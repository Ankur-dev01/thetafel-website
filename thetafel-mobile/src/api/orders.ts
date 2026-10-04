// Typed wrappers for /api/dashboard/orders/*.
// Contract mirrors thetafel-website-main routes. No new endpoints.

import { api } from './client';
import type { OrderStatus, OrdersPayload } from '@/lib/orders/types';

export function getOrders(): Promise<OrdersPayload> {
  return api.get<OrdersPayload>('/api/dashboard/orders');
}

// Advance one legal step. `to` is validated server-side against the
// order-type-aware state machine.
export function advanceOrder(id: string, to: OrderStatus): Promise<void> {
  return api.post<void>(
    `/api/dashboard/orders/${encodeURIComponent(id)}/advance`,
    { to },
  );
}

// Cancel with optional reason (≤ 500 chars trimmed).
// Server rejects `served` orders — UI hides Cancel accordingly.
export function cancelOrder(id: string, reason?: string): Promise<void> {
  const body = reason && reason.trim().length > 0 ? { reason: reason.trim() } : undefined;
  return api.post<void>(
    `/api/dashboard/orders/${encodeURIComponent(id)}/cancel`,
    body,
  );
}

// Refund (marker only — no Mollie call). Only legal from
// completed + payment_status='paid'.
export function refundOrder(id: string, reason?: string): Promise<void> {
  const body = reason && reason.trim().length > 0 ? { reason: reason.trim() } : undefined;
  return api.post<void>(
    `/api/dashboard/orders/${encodeURIComponent(id)}/refund`,
    body,
  );
}
