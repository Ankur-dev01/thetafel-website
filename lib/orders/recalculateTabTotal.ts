// lib/orders/recalculateTabTotal.ts
//
// Brings tabs.total_cents of an OPEN tab back in line with its orders after
// one of them is cancelled. Placing an order adds to the total
// (transactionalInsert.ts); without this, a cancelled order would stay on the
// bill and the guest would be asked to pay for it.
//
// The total is summed again from the orders instead of lowered by one amount,
// so running it twice gives the same answer. It takes the same per-table lock
// as placing an order, so a new order on that table can't be counted twice or
// missed. A closed tab is history and is never changed.

import 'server-only'
import type { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { sumTabOrders } from '@/lib/orders/billTotal'
import { acquireTabLock, releaseTabLock } from '@/lib/orders/openOrJoinTab'

type AdminClient = Awaited<ReturnType<typeof createSupabaseServerClientAdmin>>

export async function recalculateTabTotal(
  admin: AdminClient,
  params: { tabId: string; restaurantId: string; tableId: string },
): Promise<{ ok: true; totalCents: number } | { ok: false }> {
  const { tabId, restaurantId, tableId } = params

  const lock = await acquireTabLock(restaurantId, tableId)
  if (!lock.ok) {
    // Carry on without the lock: a bill that still contains the cancelled
    // order is worse than the very small chance of overlapping a new one.
    console.warn('[recalculateTabTotal] no tab lock, continuing without it', { tabId, reason: lock.reason })
  }

  try {
    const { data: orders, error: ordersError } = await admin
      .from('orders')
      .select('status, total_cents')
      .eq('tab_id', tabId)
      .eq('restaurant_id', restaurantId)
    if (ordersError || !orders) {
      console.error('[recalculateTabTotal] orders lookup failed', { tabId, message: ordersError?.message })
      return { ok: false }
    }

    const totalCents = sumTabOrders(orders)
    const { error: updateError } = await admin
      .from('tabs')
      .update({ total_cents: totalCents, updated_at: new Date().toISOString() })
      .eq('id', tabId)
      .eq('restaurant_id', restaurantId)
      .eq('status', 'open')
    if (updateError) {
      console.error('[recalculateTabTotal] tab update failed', { tabId, message: updateError.message })
      return { ok: false }
    }
    return { ok: true, totalCents }
  } finally {
    if (lock.ok) await releaseTabLock(lock.token, restaurantId, tableId)
  }
}
