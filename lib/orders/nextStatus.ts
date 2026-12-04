// lib/orders/nextStatus.ts
//
// THE one map of which status an order may move to next via
// POST /api/dashboard/orders/{id}/advance (APP-9).
//
// Used by:
//   - the advance route (server authority),
//   - the orders queries, which attach `next_status` / `awaits_tab_close` to
//     every order row, so the website and the mobile app render exactly the
//     buttons the server will accept instead of keeping their own copies,
//   - thetafel-mobile's fallback map, whose unit test imports this file and
//     fails if the two ever differ.
//
// Keep this file dependency-free (no imports): the mobile test loads it
// directly with Node's TypeScript stripping.
//
// Rules:
//   pending → confirmed → preparing → ready
//   ready → completed (takeaway: picked up) | served (qr)
//   served → completed, EXCEPT while the order sits on an OPEN tab: a
//     pay-at-table order is finished by closing the tab (the tab-close route
//     completes every order on it), never one by one.
//   completed / cancelled / refunded → nothing (cancel and refund have their
//     own endpoints).

export type AdvanceOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled'
  | 'refunded'

export type AdvanceContext = {
  orderType: 'qr' | 'takeaway'
  /** The order is attached to a tab whose status is still 'open'. */
  onOpenTab: boolean
}

export function nextOrderStatus(from: AdvanceOrderStatus, ctx: AdvanceContext): AdvanceOrderStatus | null {
  switch (from) {
    case 'pending':
      return 'confirmed'
    case 'confirmed':
      return 'preparing'
    case 'preparing':
      return 'ready'
    case 'ready':
      return ctx.orderType === 'takeaway' ? 'completed' : 'served'
    case 'served':
      return ctx.onOpenTab ? null : 'completed'
    default:
      return null
  }
}

/** Served, but finished only when its open tab is closed — show a hint + link to the tab, not a button. */
export function awaitsTabClose(from: AdvanceOrderStatus, ctx: AdvanceContext): boolean {
  return from === 'served' && ctx.onOpenTab
}
