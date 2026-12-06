'use client';

// lib/dashboard/actions/orderSyncContext.ts
//
// Lets an order's action button show its result the instant it is clicked.
// OrdersClient provides it; useOrderActions calls `begin` on click (the card
// and detail panel switch to the target status with a "saving" spinner),
// `fail` if the server refused (back to the real status, error shown), and
// `succeed` once the server confirmed. The optimistic status stays until
// the next payload fetched after the success arrives, so the card never
// flickers back to the old step in between.
//
// Optional: without a provider (any future caller) the hooks behave as
// before, just without the instant status switch.

import { createContext, useContext } from 'react';
import type { OrderStatus } from '@/lib/orders/transitionOrderStatus';

export type OrderSync = {
  begin: (orderId: string, to: OrderStatus) => void;
  succeed: (orderId: string) => void;
  fail: (orderId: string) => void;
};

export const OrderSyncContext = createContext<OrderSync | null>(null);

export function useOrderSync(): OrderSync | null {
  return useContext(OrderSyncContext);
}
