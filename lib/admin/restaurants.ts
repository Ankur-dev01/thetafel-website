// lib/admin/restaurants.ts
//
// Read-only queries behind /admin (service role). Rules:
//   * never select guest email or phone, and never Mollie tokens;
//   * guests appear as a FIRST NAME only;
//   * dashboard audit rows are shown as event name + time + staff name (event_data can hold guest data).
// Callers must have passed requirePlatformAdmin() first.

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ownerLoginEmails } from '@/lib/auth/ownerEmail'

export const STATUS_LABEL: Record<string, string> = {
  onboarding: 'Onboarding',
  pending_review: 'Pending review',
  live: 'Live',
  suspended: 'Unpublished',
  cancelled: 'Cancelled',
}

export type AdminRestaurantRow = {
  id: string
  slug: string
  name: string
  status: string
  ownerEmail: string | null
  city: string | null
  createdAt: string
  /** Soft-deleted (restaurants.deleted_at). Still listed: the admin sees every restaurant. */
  deletedAt: string | null
  kvk: string | null
  mollieStatus: string | null
  mollieConnected: boolean
  plan: string | null
  subscriptionStatus: string | null
  bookings30: number
  orders30: number
}

type RestaurantListRow = {
  id: string
  slug: string
  status: string
  display_name: string | null
  legal_name: string | null
  name: string | null
  legal_address_city: string | null
  created_at: string
  deleted_at: string | null
  kvk_number: string | null
  mollie_status: string | null
  subscription_tier: string | null
  user_id: string
}

const firstName = (full: string | null | undefined): string => (full ?? '').trim().split(/\s+/)[0] || '—'

async function countSince(admin: SupabaseClient, table: 'bookings' | 'orders', restaurantId: string, sinceIso: string): Promise<number> {
  const { count } = await admin
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq('restaurant_id', restaurantId)
    .gte('created_at', sinceIso)
  return count ?? 0
}

/** Every row of a query, page by page (PostgREST caps one response at 1000 rows). Throws on a database error: an
 *  error must never look like "no restaurants". */
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const PAGE = 1000
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw new Error(`admin list query failed: ${error.message}`)
    const rows = data ?? []
    out.push(...rows)
    if (rows.length < PAGE) break
  }
  return out
}

export async function listRestaurants(
  admin: SupabaseClient,
  opts: { q?: string; status?: string } = {},
): Promise<{ rows: AdminRestaurantRow[]; pendingCount: number; statusCounts: Record<string, number> }> {
  // EVERY restaurant, soft-deleted ones included (flagged in the list, never hidden), and no inner joins:
  // owner, subscription, KVK, Mollie are all optional extras that show as "—" when missing.
  const base = await fetchAll<RestaurantListRow>((from, to) =>
    admin
      .from('restaurants')
      .select('id, slug, status, display_name, legal_name, name, legal_address_city, created_at, deleted_at, kvk_number, mollie_status, subscription_tier, user_id')
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to),
  )

  const [emailByUser, subs] = await Promise.all([
    ownerLoginEmails(admin, base.map((r) => r.user_id)),
    fetchAll<{ restaurant_id: string; tier: string; status: string; created_at: string }>((from, to) =>
      admin.from('subscriptions').select('restaurant_id, tier, status, created_at').order('created_at', { ascending: false }).order('id').range(from, to),
    ),
  ])
  const subByRestaurant = new Map<string, { tier: string; status: string }>()
  for (const s of subs) {
    if (!subByRestaurant.has(s.restaurant_id)) subByRestaurant.set(s.restaurant_id, { tier: s.tier, status: s.status })
  }

  const statusCounts: Record<string, number> = {}
  for (const r of base) statusCounts[r.status] = (statusCounts[r.status] ?? 0) + 1

  const q = (opts.q ?? '').trim().toLowerCase()
  const filtered = base.filter((r) => {
    if (opts.status && r.status !== opts.status) return false
    if (!q) return true
    const hay = [r.display_name, r.legal_name, r.name, r.slug, emailByUser.get(r.user_id), r.kvk_number].join(' ').toLowerCase()
    return hay.includes(q)
  })

  // Pending review first, then newest. (Counts per restaurant: a handful of cheap head queries;
  // revisit with an aggregate if the list ever grows past a few hundred restaurants.)
  filtered.sort((a, b) => {
    const pa = a.status === 'pending_review' ? 0 : 1
    const pb = b.status === 'pending_review' ? 0 : 1
    return pa - pb || b.created_at.localeCompare(a.created_at)
  })

  const since = new Date(Date.now() - 30 * 86_400_000).toISOString()
  const rows = await Promise.all(
    filtered.map(async (r): Promise<AdminRestaurantRow> => {
      const [bookings30, orders30] = await Promise.all([countSince(admin, 'bookings', r.id, since), countSince(admin, 'orders', r.id, since)])
      const sub = subByRestaurant.get(r.id)
      return {
        id: r.id,
        slug: r.slug,
        name: r.display_name ?? r.legal_name ?? r.name ?? r.slug,
        status: r.status,
        ownerEmail: emailByUser.get(r.user_id) ?? null,
        city: r.legal_address_city,
        createdAt: r.created_at,
        deletedAt: r.deleted_at,
        kvk: r.kvk_number,
        mollieStatus: r.mollie_status,
        mollieConnected: r.mollie_status === 'verified',
        plan: sub?.tier ?? r.subscription_tier,
        subscriptionStatus: sub?.status ?? null,
        bookings30,
        orders30,
      }
    }),
  )

  return { rows, pendingCount: statusCounts.pending_review ?? 0, statusCounts }
}

// ── detail ───────────────────────────────────────────────────────────────────

export type AdminRestaurantDetail = {
  restaurant: Record<string, unknown> & { id: string; slug: string; status: string; name: string }
  ownerEmail: string | null
  /** Soft-deleted? (restaurants.deleted_at). The detail page still opens and says so. */
  deletedAt: string | null
  onboarding: { label: string; value: string }[]
  staff: { name: string; role: string; active: boolean; language: string | null; lastActive: string | null }[]
  mollie: { status: string | null; initiatedAt: string | null; verifiedAt: string | null; organizationId: string | null }
  subscriptions: { tier: string; status: string; monthlyCents: number | null; trialEndsAt: string | null; periodEnd: string | null; cancelledAt: string | null }[]
  invoices: { invoiceNumber: string | null; kind: string; status: string; amountCents: number; currency: string; paidAt: string | null; createdAt: string }[]
  bookings: { ref: string; slot: string; partySize: number; status: string; source: string | null; firstName: string }[]
  orders: { ref: string; type: string; status: string; paymentStatus: string; totalCents: number; createdAt: string; firstName: string }[]
  activity: { event: string; at: string; who: string | null }[]
}

const yn = (b: unknown) => (b ? 'yes' : 'no')

export async function getRestaurantDetail(admin: SupabaseClient, id: string): Promise<AdminRestaurantDetail | null> {
  // Explicit column list: no Mollie tokens, no secrets.
  const { data: r } = await admin
    .from('restaurants')
    .select(
      [
        'id', 'user_id', 'status', 'name', 'slug', 'display_name', 'legal_name', 'trade_name', 'legal_form', 'sbi_code', 'kvk_number', 'kvk_verified_at',
        'btw_number', 'director_name', 'contact_email', 'contact_phone', 'website', 'cuisine_type', 'neighbourhood',
        'legal_address_street', 'legal_address_house_number', 'legal_address_house_letter', 'legal_address_house_number_addition',
        'legal_address_postcode', 'legal_address_city', 'created_at', 'submitted_at', 'went_live_at', 'current_onboarding_step',
        'service_reservations_enabled', 'service_takeaway_enabled', 'service_qr_enabled', 'service_delivery_enabled',
        'slot_interval_minutes', 'occupancy_duration_minutes', 'min_lead_time_minutes', 'booking_window_days', 'max_party_size',
        'noshow_prepaid_enabled', 'noshow_prepaid_amount_cents', 'noshow_prepaid_threshold',
        'takeaway_prep_time_minutes', 'takeaway_min_order_cents', 'takeaway_accepting_orders',
        'qr_plan', 'qr_codes_generated_at', 'qr_pay_now_enabled', 'qr_pay_at_table_enabled', 'menu_same_for_both', 'menu_cuisine_description',
        'mollie_status', 'mollie_initiated_at', 'mollie_verified_at', 'mollie_organization_id',
        'subscription_tier', 'paused_at', 'pause_reason', 'marketplace_visible', 'deleted_at',
      ].join(','),
    )
    .eq('id', id)
    .maybeSingle()
  if (!r) return null
  const row = r as unknown as Record<string, unknown> & { id: string; user_id: string; slug: string; status: string }

  const [
    owner,
    { data: staffRows },
    { data: subs },
    { data: payments },
    { data: contract },
    tables,
    zones,
    categories,
    items,
    hours,
    { data: bookings },
    { data: orders },
    { data: activity },
  ] = await Promise.all([
    ownerLoginEmails(admin, [row.user_id]),
    admin.from('restaurant_staff').select('id, user_id, display_name, role, language, deactivated_at, last_active_at').eq('restaurant_id', id).order('created_at'),
    admin.from('subscriptions').select('tier, status, monthly_amount_cents, trial_ends_at, current_period_end, cancelled_at, created_at').eq('restaurant_id', id).order('created_at', { ascending: false }),
    admin.from('payments').select('invoice_number, kind, status, amount_cents, currency, paid_at, created_at').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(25),
    admin.from('contracts').select('version, signed_at, signed_name, locale_signed').eq('restaurant_id', id).order('signed_at', { ascending: false }).limit(1).maybeSingle<{ version: string; signed_at: string | null; signed_name: string | null; locale_signed: string | null }>(),
    admin.from('restaurant_tables').select('id', { count: 'exact', head: true }).eq('restaurant_id', id).is('deleted_at', null),
    admin.from('zones').select('id', { count: 'exact', head: true }).eq('restaurant_id', id).is('deleted_at', null),
    admin.from('menu_categories').select('id', { count: 'exact', head: true }).eq('restaurant_id', id),
    admin.from('menu_items').select('id', { count: 'exact', head: true }).eq('restaurant_id', id),
    admin.from('availability').select('id', { count: 'exact', head: true }).eq('restaurant_id', id).eq('is_active', true),
    admin.from('bookings').select('booking_ref, slot_time, party_size, status, source, guest_id').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(50),
    admin.from('orders').select('order_ref, order_type, status, payment_status, total_cents, created_at, guest_id').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(50),
    admin.from('dashboard_audit_logs').select('event_type, created_at, staff_id').eq('restaurant_id', id).order('created_at', { ascending: false }).limit(50),
  ])

  const guestIds = [
    ...new Set([
      ...((bookings ?? []) as { guest_id: string | null }[]).map((b) => b.guest_id),
      ...((orders ?? []) as { guest_id: string | null }[]).map((o) => o.guest_id),
    ].filter((g): g is string => Boolean(g))),
  ]
  const { data: guests } = guestIds.length ? await admin.from('guests').select('id, full_name').in('id', guestIds) : { data: [] as { id: string; full_name: string }[] }
  const nameByGuest = new Map(((guests ?? []) as { id: string; full_name: string }[]).map((g) => [g.id, firstName(g.full_name)]))

  const staffList = (staffRows ?? []) as { id: string; user_id: string | null; display_name: string; role: string; language: string | null; deactivated_at: string | null; last_active_at: string | null }[]
  const staffNameById = new Map(staffList.map((s) => [s.id, s.display_name]))

  const str = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v))
  const onboarding: { label: string; value: string }[] = [
    { label: 'Onboarding step', value: str(row.current_onboarding_step) },
    { label: 'Submitted', value: str(row.submitted_at) },
    { label: 'Went live', value: str(row.went_live_at) },
    { label: 'Contract signed', value: contract?.signed_at ? `${contract.signed_at} by ${str(contract.signed_name)} (v${contract.version}, ${str(contract.locale_signed)})` : 'no' },
    { label: 'Services', value: `reservations ${yn(row.service_reservations_enabled)}, takeaway ${yn(row.service_takeaway_enabled)}, QR ${yn(row.service_qr_enabled)}, delivery ${yn(row.service_delivery_enabled)}` },
    { label: 'Opening hours rows', value: str(hours.count) },
    { label: 'Zones / tables', value: `${zones.count ?? 0} / ${tables.count ?? 0}` },
    { label: 'Menu', value: `${categories.count ?? 0} categories, ${items.count ?? 0} items${row.menu_same_for_both ? '' : ' (separate takeaway/QR menus)'}` },
    { label: 'Booking rules', value: `slots every ${str(row.slot_interval_minutes)} min, table time ${str(row.occupancy_duration_minutes)} min, lead ${str(row.min_lead_time_minutes)} min, window ${str(row.booking_window_days)} days, max party ${str(row.max_party_size)}` },
    { label: 'No-show deposit', value: row.noshow_prepaid_enabled ? `on (${str(row.noshow_prepaid_amount_cents)} cents per guest, from ${str(row.noshow_prepaid_threshold)} guests)` : 'off' },
    { label: 'Takeaway', value: `prep ${str(row.takeaway_prep_time_minutes)} min, minimum ${str(row.takeaway_min_order_cents)} cents, accepting ${yn(row.takeaway_accepting_orders)}` },
    { label: 'QR', value: `plan ${str(row.qr_plan)}, codes generated ${str(row.qr_codes_generated_at)}, pay now ${yn(row.qr_pay_now_enabled)}, pay at table ${yn(row.qr_pay_at_table_enabled)}` },
    { label: 'Paused', value: row.paused_at ? `${str(row.paused_at)} (${str(row.pause_reason)})` : 'no' },
  ]

  return {
    restaurant: { ...row, name: String(row.display_name ?? row.legal_name ?? row.name ?? row.slug) } as AdminRestaurantDetail['restaurant'],
    ownerEmail: owner.get(row.user_id) ?? null,
    deletedAt: (row.deleted_at as string | null) ?? null,
    onboarding,
    staff: staffList.map((s) => ({ name: s.display_name, role: s.role, active: s.deactivated_at === null, language: s.language, lastActive: s.last_active_at })),
    mollie: {
      status: (row.mollie_status as string | null) ?? null,
      initiatedAt: (row.mollie_initiated_at as string | null) ?? null,
      verifiedAt: (row.mollie_verified_at as string | null) ?? null,
      organizationId: (row.mollie_organization_id as string | null) ?? null,
    },
    subscriptions: ((subs ?? []) as { tier: string; status: string; monthly_amount_cents: number | null; trial_ends_at: string | null; current_period_end: string | null; cancelled_at: string | null }[]).map((s) => ({
      tier: s.tier,
      status: s.status,
      monthlyCents: s.monthly_amount_cents,
      trialEndsAt: s.trial_ends_at,
      periodEnd: s.current_period_end,
      cancelledAt: s.cancelled_at,
    })),
    invoices: ((payments ?? []) as { invoice_number: string | null; kind: string; status: string; amount_cents: number; currency: string; paid_at: string | null; created_at: string }[]).map((p) => ({
      invoiceNumber: p.invoice_number,
      kind: p.kind,
      status: p.status,
      amountCents: p.amount_cents,
      currency: p.currency,
      paidAt: p.paid_at,
      createdAt: p.created_at,
    })),
    bookings: ((bookings ?? []) as { booking_ref: string; slot_time: string; party_size: number; status: string; source: string | null; guest_id: string | null }[]).map((b) => ({
      ref: b.booking_ref,
      slot: b.slot_time,
      partySize: b.party_size,
      status: b.status,
      source: b.source,
      firstName: b.guest_id ? nameByGuest.get(b.guest_id) ?? '—' : '—',
    })),
    orders: ((orders ?? []) as { order_ref: string; order_type: string; status: string; payment_status: string; total_cents: number; created_at: string; guest_id: string | null }[]).map((o) => ({
      ref: o.order_ref,
      type: o.order_type,
      status: o.status,
      paymentStatus: o.payment_status,
      totalCents: o.total_cents,
      createdAt: o.created_at,
      firstName: o.guest_id ? nameByGuest.get(o.guest_id) ?? '—' : '—',
    })),
    activity: ((activity ?? []) as { event_type: string; created_at: string; staff_id: string | null }[]).map((a) => ({
      event: a.event_type,
      at: a.created_at,
      who: a.staff_id ? staffNameById.get(a.staff_id) ?? null : null,
    })),
  }
}

export async function latestAdminAudit(admin: SupabaseClient, limit = 200) {
  const { data } = await admin
    .from('admin_audit_logs')
    .select('id, admin_user_id, action, restaurant_id, details, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  const rows = (data ?? []) as { id: string; admin_user_id: string; action: string; restaurant_id: string | null; details: Record<string, unknown>; created_at: string }[]

  const adminIds = [...new Set(rows.map((r) => r.admin_user_id))]
  const restaurantIds = [...new Set(rows.map((r) => r.restaurant_id).filter((x): x is string => Boolean(x)))]
  const [{ data: profiles }, { data: restaurants }] = await Promise.all([
    adminIds.length ? admin.from('profiles').select('id, email').in('id', adminIds) : Promise.resolve({ data: [] as { id: string; email: string }[] }),
    restaurantIds.length ? admin.from('restaurants').select('id, slug, display_name, legal_name, name').in('id', restaurantIds) : Promise.resolve({ data: [] as { id: string; slug: string; display_name: string | null; legal_name: string | null; name: string | null }[] }),
  ])
  const email = new Map(((profiles ?? []) as { id: string; email: string }[]).map((p) => [p.id, p.email]))
  const rest = new Map(((restaurants ?? []) as { id: string; slug: string; display_name: string | null; legal_name: string | null; name: string | null }[]).map((r) => [r.id, { slug: r.slug, name: r.display_name ?? r.legal_name ?? r.name ?? r.slug }]))
  return rows.map((r) => ({
    id: r.id,
    admin: email.get(r.admin_user_id) ?? r.admin_user_id,
    action: r.action,
    restaurantId: r.restaurant_id,
    restaurant: r.restaurant_id ? rest.get(r.restaurant_id) ?? null : null,
    details: r.details,
    at: r.created_at,
  }))
}
