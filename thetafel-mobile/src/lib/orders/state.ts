// Pure state helpers ported from
// `thetafel-website-main/lib/dashboard/format/orderStatus.ts` and the
// advance route's `legalNextStatuses`. Server remains authoritative; these
// helpers only decide what the mobile UI shows.

import type { OrderListRow, OrderStatus, OrderType } from './types';

export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'served',
];

export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = [
  'completed',
  'cancelled',
  'refunded',
];

export function isActive(status: OrderStatus): boolean {
  return (ACTIVE_ORDER_STATUSES as readonly string[]).includes(status);
}

export function isTerminal(status: OrderStatus): boolean {
  return (TERMINAL_ORDER_STATUSES as readonly string[]).includes(status);
}

// Mirrors the website's advance-endpoint state machine (order-type-aware).
export function legalAdvanceTarget(
  status: OrderStatus,
  orderType: OrderType,
): OrderStatus | null {
  switch (status) {
    case 'pending':
      return 'confirmed';
    case 'confirmed':
      return 'preparing';
    case 'preparing':
      return 'ready';
    case 'ready':
      return orderType === 'takeaway' ? 'completed' : 'served';
    case 'served':
      return 'completed';
    default:
      return null;
  }
}

/** Legacy English label (kept for callers that haven't moved to the i18n
 *  key yet). Prefer `advanceButtonLabelKey` + `t(...)`. */
export function advanceButtonLabel(
  status: OrderStatus,
  orderType: OrderType,
): string | null {
  switch (status) {
    case 'pending':
      return 'Accept';
    case 'confirmed':
      return 'Start preparing';
    case 'preparing':
      return 'Mark ready';
    case 'ready':
      return orderType === 'takeaway' ? 'Complete' : 'Serve';
    case 'served':
      return 'Complete';
    default:
      return null;
  }
}

/** i18n key under `orders_advance.*`, or null when there's no next step. */
export function advanceButtonLabelKey(
  status: OrderStatus,
  orderType: OrderType,
): string | null {
  switch (status) {
    case 'pending':
      return 'orders_advance.accept';
    case 'confirmed':
      return 'orders_advance.startPreparing';
    case 'preparing':
      return 'orders_advance.markReady';
    case 'ready':
      return orderType === 'takeaway' ? 'orders_advance.complete' : 'orders_advance.serve';
    case 'served':
      return 'orders_advance.complete';
    default:
      return null;
  }
}

const CANCELABLE_STATUSES: readonly OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
];

export function canCancel(order: OrderListRow): boolean {
  return (CANCELABLE_STATUSES as readonly string[]).includes(order.status);
}

// Refund is UI-legal only when completed AND paid — mirrors the server route.
// Owner-only gating is layered on top by the caller (checks staff_role).
export function canRefund(order: OrderListRow): boolean {
  return order.status === 'completed' && order.payment_status === 'paid';
}

export function elapsedMinutes(iso: string, now: Date = new Date()): number {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return NaN;
  return Math.max(0, Math.round((now.getTime() - t) / 60_000));
}

export function elapsedLabel(iso: string, now: Date = new Date()): string {
  const mins = elapsedMinutes(iso, now);
  if (Number.isNaN(mins)) return '—';
  if (mins < 1) return 'just now';
  if (mins === 1) return '1 min ago';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours === 1) return '1 h ago';
  return `${hours} h ago`;
}

// Bucket for the New / In progress / Ready / Served sections on the list.
export type OrderBucket = 'new' | 'inProgress' | 'ready' | 'served' | 'terminal';

export function bucketFor(status: OrderStatus): OrderBucket {
  switch (status) {
    case 'pending':
    case 'confirmed':
      return 'new';
    case 'preparing':
      return 'inProgress';
    case 'ready':
      return 'ready';
    case 'served':
      return 'served';
    case 'completed':
    case 'cancelled':
    case 'refunded':
      return 'terminal';
  }
}
