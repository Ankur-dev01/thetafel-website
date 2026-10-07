import 'server-only'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'

/** True once the order's payment_status is 'paid' (QR pay-now and takeaway). */
export async function isOrderPaid(orderId: string): Promise<boolean> {
  try {
    const admin = await createSupabaseServerClientAdmin()
    const { data } = await admin
      .from('orders')
      .select('payment_status')
      .eq('id', orderId)
      .maybeSingle<{ payment_status: string | null }>()
    return data?.payment_status === 'paid'
  } catch {
    return false
  }
}
