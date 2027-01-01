// lib/consumer/guestLanguage.ts
//
// The language a guest booked or ordered in. Bookings and orders have no language column; the first
// magic_links row made with the booking or order holds it. Dutch when it is missing (older rows).

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

export async function guestLanguage(
  admin: SupabaseClient,
  target: { bookingId: string } | { orderId: string },
): Promise<'nl' | 'en'> {
  const isBooking = 'bookingId' in target
  const { data, error } = await admin
    .from('magic_links')
    .select('locale')
    .eq(isBooking ? 'booking_id' : 'order_id', isBooking ? target.bookingId : target.orderId)
    .eq('purpose', isBooking ? 'manage_booking' : 'view_order')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle<{ locale: string | null }>()
  if (error) console.error('[guestLanguage] lookup failed, using Dutch', error.message)
  return data?.locale === 'en' ? 'en' : 'nl'
}
