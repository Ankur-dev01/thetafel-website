// Fallback copy of the server's order advance map (APP-9).
//
// The server attaches `next_status` / `awaits_tab_close` to every order it
// returns (website lib/orders/nextStatus.ts), and the app uses those. This
// copy is only used if a row arrives without them (an older server).
// nextStatusFallback.test.mjs imports BOTH files and fails if they ever
// disagree, so app and server can't drift apart again.
//
// Keep this file dependency-free: the test loads it directly in Node.

export type FallbackOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export type FallbackContext = {
  orderType: 'qr' | 'takeaway';
  /** The order sits on a tab that is still open. */
  onOpenTab: boolean;
};

export function fallbackNextStatus(
  from: FallbackOrderStatus,
  ctx: FallbackContext,
): FallbackOrderStatus | null {
  switch (from) {
    case 'pending':
      return 'confirmed';
    case 'confirmed':
      return 'preparing';
    case 'preparing':
      return 'ready';
    case 'ready':
      return ctx.orderType === 'takeaway' ? 'completed' : 'served';
    case 'served':
      return ctx.onOpenTab ? null : 'completed';
    default:
      return null;
  }
}

export function fallbackAwaitsTabClose(from: FallbackOrderStatus, ctx: FallbackContext): boolean {
  return from === 'served' && ctx.onOpenTab;
}
