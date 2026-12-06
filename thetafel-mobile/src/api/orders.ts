// Typed wrappers for /api/dashboard/orders/*.
// Contract mirrors thetafel-website-main routes.

import { api } from './client';
import type {
  OrderDetailPayload,
  OrderHistoryPayload,
  OrderStatus,
  OrdersPayload,
} from '@/lib/orders/types';

export function getOrders(): Promise<OrdersPayload> {
  return api.get<OrdersPayload>('/api/dashboard/orders');
}

// One order with its item lines, any day.
export function getOrder(id: string): Promise<OrderDetailPayload> {
  return api.get<OrderDetailPayload>(`/api/dashboard/orders/${encodeURIComponent(id)}`);
}

// Every order of one restaurant day (YYYY-MM-DD), newest first.
export function getOrderHistory(date: string): Promise<OrderHistoryPayload> {
  return api.get<OrderHistoryPayload>(
    `/api/dashboard/orders/history?date=${encodeURIComponent(date)}`,
  );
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
