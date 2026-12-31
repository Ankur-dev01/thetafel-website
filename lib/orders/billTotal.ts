// lib/orders/billTotal.ts
//
// Which orders count towards a table's bill. Pure and client-safe, so the
// server (tab total, tab list) and the dashboard (bill detail) can't disagree.

/** Cancelled and refunded orders stay visible but nobody pays for them. */
export function isOffBill(status: string): boolean {
  return status === 'cancelled' || status === 'refunded'
}

/** What the guest owes: every order on the tab that is still on the bill. */
export function sumTabOrders(orders: { status: string; total_cents: number }[]): number {
  return orders.reduce((sum, o) => (isOffBill(o.status) ? sum : sum + o.total_cents), 0)
}
