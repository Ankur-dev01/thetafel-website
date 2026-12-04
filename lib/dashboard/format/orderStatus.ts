import type { OrderStatus } from '@/lib/orders/transitionOrderStatus'
import type { StatusTone } from '@/components/dashboard/ui/StatusChip'

/**
 * Pure order_status → { tone, isActive } mapping shared by the queries layer
 * (active/terminal split) and the client status chip. Translation goes
 * through next-intl (`t('status.' + status)`) at render time, matching every
 * other status chip in the dashboard (see BookingRow.tsx) rather than baking
 * bilingual strings into this file.
 */

export type OrderStatusMapping = {
  tone: StatusTone
  isActive: boolean
}

const MAPPING: Record<OrderStatus, OrderStatusMapping> = {
  pending: { tone: 'warning', isActive: true },
  confirmed: { tone: 'warning', isActive: true },
  preparing: { tone: 'warning', isActive: true },
  ready: { tone: 'success', isActive: true },
  // Served orders stay in the active queue until staff completes them —
  // `served → completed` is the only transition out (transitionOrderStatus.ts).
  served: { tone: 'success', isActive: true },
  completed: { tone: 'neutral', isActive: false },
  cancelled: { tone: 'neutral', isActive: false },
  refunded: { tone: 'neutral', isActive: false },
}

export function getOrderStatusMapping(status: OrderStatus): OrderStatusMapping {
  return MAPPING[status]
}

export const ACTIVE_ORDER_STATUSES = (Object.keys(MAPPING) as OrderStatus[]).filter(
  (s) => MAPPING[s].isActive,
)

export const TERMINAL_ORDER_STATUSES = (Object.keys(MAPPING) as OrderStatus[]).filter(
  (s) => !MAPPING[s].isActive,
)

export type OrderNextAction = {
  /** Key suffix under `dashboard.orders.action.*`. */
  key: string
  /** The status this action's button advances to — passed straight to `useOrderActions().advance()`. */
  to: OrderStatus
}

/**
 * The single inline next-action for an order. The target comes from the
 * server-computed `next_status` (lib/orders/nextStatus.ts — the same map the
 * advance route enforces), so the button can never offer a step the server
 * refuses (APP-9). Null when there is no next step: terminal orders, and
 * served orders on a still-open tab (finished by closing the tab).
 */
export function nextAction(order: { status: OrderStatus; next_status: OrderStatus | null }): OrderNextAction | null {
  const to = order.next_status
  if (!to) return null
  switch (to) {
    case 'confirmed':
      return { key: 'accept', to }
    case 'preparing':
      return { key: 'startPreparing', to }
    case 'ready':
      return { key: 'markReady', to }
    case 'served':
      return { key: 'markServed', to }
    case 'completed':
      return order.status === 'ready' ? { key: 'markPickedUp', to } : { key: 'complete', to }
    default:
      return null
  }
}
