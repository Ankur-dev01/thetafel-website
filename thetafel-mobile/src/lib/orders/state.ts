// Pure state helpers ported from
// `thetafel-website-main/lib/dashboard/format/orderStatus.ts` and the
// advance route's `legalNextStatuses`. Server remains authoritative; these
// helpers only decide what the mobile UI shows.

import { fallbackAwaitsTabClose, fallbackNextStatus } from './nextStatusFallback';
import type { OrderListRow, OrderStatus } from './types';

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

type AdvanceInput = Pick<OrderListRow, 'status' | 'order_type' | 'tab_id'> &
  Partial<Pick<OrderListRow, 'next_status' | 'awaits_tab_close'>>;

// Before APP-9 the app kept its own map with `served → completed`, which the
// server refuses for pay-at-table orders ("illegal transition"). The server
// now sends `next_status` with every order; the fallback (same map, kept in
// sync by a unit test) only covers rows from an older server, and treats any
// tab as open — the safe side: no button rather than a refused one.
function fallbackCtx(order: AdvanceInput) {
  return { orderType: order.order_type, onOpenTab: order.tab_id != null };
}

/** The status the advance button moves to, or null for no button. */
export function legalAdvanceTarget(order: AdvanceInput): OrderStatus | null {
  if (order.next_status !== undefined) return order.next_status;
  return fallbackNextStatus(order.status, fallbackCtx(order));
}

/** Served on an open tab: show "completed when the tab is closed" + a link to the tab. */
export function awaitsTabClose(order: AdvanceInput): boolean {
  if (order.awaits_tab_close !== undefined) return order.awaits_tab_close;
  return fallbackAwaitsTabClose(order.status, fallbackCtx(order));
}

/** i18n key under `orders_advance.*` for the advance button, or null when there's no next step. */
export function advanceButtonLabelKey(order: AdvanceInput): string | null {
  switch (legalAdvanceTarget(order)) {
    case 'confirmed':
      return 'orders_advance.accept';
    case 'preparing':
      return 'orders_advance.startPreparing';
    case 'ready':
      return 'orders_advance.markReady';
    case 'served':
      return 'orders_advance.serve';
    case 'completed':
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

export function elapsedLabel(iso: string, now: Date = new Date(), locale: 'nl' | 'en' = 'en'): string {
  const mins = elapsedMinutes(iso, now);
  if (Number.isNaN(mins)) return '—';
  const nl = locale === 'nl';
  if (mins < 1) return nl ? 'zojuist' : 'just now';
  if (mins < 60) return nl ? `${mins} min geleden` : `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  return nl ? `${hours} u geleden` : `${hours} h ago`;
}

/** The bare time ("5 min", "2 u"), for next to an "Elapsed" label where space is short. */
export function elapsedShort(iso: string, now: Date = new Date(), locale: 'nl' | 'en' = 'en'): string {
  const mins = elapsedMinutes(iso, now);
  if (Number.isNaN(mins)) return '—';
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)} ${locale === 'nl' ? 'u' : 'h'}`;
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
