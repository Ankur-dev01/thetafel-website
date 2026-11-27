import 'server-only'
import { cache } from 'react'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { canTakeOnlinePayments, ONLINE_PAYMENT_GUARD_COLUMNS, type MollieConnectionFields } from './onlinePayments'

/**
 * Server-side lookup for consumer pages, which read the restaurant through the anonymous client and
 * cannot (and must not) see Mollie fields. Returns only a boolean — no token ever leaves the server.
 * One query per request (React.cache). Any error counts as "not available": better to hide online
 * payment than to offer one that fails after the guest submits.
 */
export const onlinePaymentsAvailable = cache(async (restaurantId: string): Promise<boolean> => {
  try {
    const admin = await createSupabaseServerClientAdmin()
    const { data, error } = await admin
      .from('restaurants')
      .select(ONLINE_PAYMENT_GUARD_COLUMNS)
      .eq('id', restaurantId)
      .maybeSingle<MollieConnectionFields>()
    if (error) {
      console.error('[onlinePayments] lookup failed', { code: error.code })
      return false
    }
    return canTakeOnlinePayments(data)
  } catch (err) {
    console.error('[onlinePayments] lookup failed', err instanceof Error ? err.message : 'unknown')
    return false
  }
})
