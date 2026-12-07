// lib/dashboard/orderRoleView.ts
//
// What each staff role sees of the order queue, and which next step it gets a
// button for. The server applies this to every orders payload (list, detail,
// history) before sending it, so the website and the mobile app — which both
// render the `next_status` they are given — show the same buttons the
// advance route will accept for that person.
//
// The kitchen cooks: it sees an order only once it is accepted (status
// 'confirmed' or later; 'pending' means the guest has not paid yet / nobody
// accepted it) and moves it only through the cooking steps:
//   confirmed → preparing → ready.
// Accepting (pending → confirmed) is `order.accept`; everything after 'ready'
// (served, picked up, completed) is `order.serve`. Both are owner / manager /
// service only — see lib/dashboard/permissions.ts.

import { can, type DashboardAction, type StaffRole } from '@/lib/dashboard/permissions'

type StatusRow = { status: string; next_status: string | null }

/** The extra permission needed to move an order on from `from`, on top of order.status.advance. */
export function advanceActionFor(from: string): DashboardAction {
  if (from === 'pending') return 'order.accept'
  if (from === 'ready' || from === 'served') return 'order.serve'
  return 'order.status.advance'
}

export function roleMayAdvanceFrom(role: StaffRole, from: string): boolean {
  return can(role, 'order.status.advance') && can(role, advanceActionFor(from))
}

/** Kitchen never sees an order that nobody has accepted yet. */
export function roleSeesOrder(role: StaffRole, order: { status: string }): boolean {
  return !(role === 'kitchen' && order.status === 'pending')
}

/** Clears `next_status` when this role may not take that step, so no button is drawn for it. */
export function orderRowForRole<T extends StatusRow>(row: T, role: StaffRole): T {
  if (row.next_status === null || roleMayAdvanceFrom(role, row.status)) return row
  return { ...row, next_status: null }
}

export function ordersPayloadForRole<
  P extends { active: R[]; completedToday: R[]; server_max_created_at: string | null },
  R extends StatusRow & { created_at: string },
>(payload: P, role: StaffRole): P {
  const active = payload.active.filter((o) => roleSeesOrder(role, o)).map((o) => orderRowForRole(o, role))
  const completedToday = payload.completedToday.map((o) => orderRowForRole(o, role))
  const createdAts = [...active, ...completedToday].map((o) => o.created_at)
  return {
    ...payload,
    active,
    completedToday,
    server_max_created_at: createdAts.length ? createdAts.reduce((m, c) => (c > m ? c : m)) : null,
  }
}

/** One order's detail as `role` may see it: null (treated as not found) when the role may not see it. */
export function orderDetailForRole<P extends { order: StatusRow }>(payload: P | null, role: StaffRole): P | null {
  if (!payload || !roleSeesOrder(role, payload.order)) return null
  return { ...payload, order: orderRowForRole(payload.order, role) }
}

/** A day of order history as `role` may see it: no advance step the role may not take. */
export function orderHistoryForRole<P extends { orders: R[] }, R extends StatusRow>(payload: P, role: StaffRole): P {
  return { ...payload, orders: payload.orders.map((o) => orderRowForRole(o, role)) }
}
