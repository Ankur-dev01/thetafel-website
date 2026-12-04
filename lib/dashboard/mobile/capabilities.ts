// lib/dashboard/mobile/capabilities.ts
//
// GET /api/dashboard/me — what the mobile app may show for a role + plan.
//
// Everything here is DERIVED from the one permission map
// (lib/dashboard/permissions.ts → can(role, action) / canViewPath) and the tier
// rank. There is deliberately no second hand-written role table: the app never
// keeps its own copy of the permission map, and a change to permissions.ts
// changes /me automatically.
//
// `can` key  →  server action(s) it is computed from (ALL must be allowed):
//   bookings_read      booking.read
//   bookings_manage    booking.mark_attended + booking.mark_no_show + booking.cancel + booking.walk_in.create
//   bookings_edit      booking.edit
//   deposit_refund     booking.refund_deposit
//   orders_read        order.read
//   orders_manage      order.status.advance   (advance only; cancel is order.cancel = owner/manager/service)
//   orders_accept      order.accept           (pending → confirmed; kitchen can't, APP-12)
//   orders_cancel      order.cancel
//   order_refund       order.refund
//   tabs_manage        tab.close
//   menu_read          menu.read
//   menu_edit          menu.item.edit + menu.category.edit
//   guests_read        guests.read            + Plus tier
//   guests_edit        guests.note.edit       + Plus tier
//   guests_vip         guests.vip.toggle      + Premium tier   (extra key; the website gates VIP on Premium)
//   guests_export      guests.export          + Plus tier
//   insights_read      insights.read          + Plus tier
//   insights_revenue   insights.read          + Premium tier
//   settings_edit      settings.hours/floor/booking/ordering/qr .edit
//   staff_manage       settings.staff.invite
//   payments_manage    settings.payments.reconnect
//   billing_manage     settings.billing.change_tier
//   pause_restaurant   restaurant.pause

import { can, canViewPath, type DashboardAction, type StaffRole } from '@/lib/dashboard/permissions'
import { tierAtLeast, type RestaurantTier } from '@/lib/dashboard/tierRank'

export type MeCanKey =
  | 'bookings_read'
  | 'bookings_manage'
  | 'bookings_edit'
  | 'deposit_refund'
  | 'orders_read'
  | 'orders_manage'
  | 'orders_accept'
  | 'orders_cancel'
  | 'order_refund'
  | 'tabs_manage'
  | 'menu_read'
  | 'menu_edit'
  | 'guests_read'
  | 'guests_edit'
  | 'guests_vip'
  | 'guests_export'
  | 'insights_read'
  | 'insights_revenue'
  | 'settings_edit'
  | 'staff_manage'
  | 'payments_manage'
  | 'billing_manage'
  | 'pause_restaurant'

const ACTIONS: Record<MeCanKey, readonly DashboardAction[]> = {
  bookings_read: ['booking.read'],
  bookings_manage: ['booking.mark_attended', 'booking.mark_no_show', 'booking.cancel', 'booking.walk_in.create'],
  bookings_edit: ['booking.edit'],
  deposit_refund: ['booking.refund_deposit'],
  orders_read: ['order.read'],
  orders_manage: ['order.status.advance'],
  orders_accept: ['order.accept'],
  orders_cancel: ['order.cancel'],
  order_refund: ['order.refund'],
  tabs_manage: ['tab.close'],
  menu_read: ['menu.read'],
  menu_edit: ['menu.item.edit', 'menu.category.edit'],
  guests_read: ['guests.read'],
  guests_edit: ['guests.note.edit'],
  guests_vip: ['guests.vip.toggle'],
  guests_export: ['guests.export'],
  insights_read: ['insights.read'],
  insights_revenue: ['insights.read'],
  settings_edit: [
    'settings.hours.edit',
    'settings.floor.edit',
    'settings.booking.edit',
    'settings.ordering.edit',
    'settings.qr.edit',
  ],
  staff_manage: ['settings.staff.invite'],
  payments_manage: ['settings.payments.reconnect'],
  billing_manage: ['settings.billing.change_tier'],
  pause_restaurant: ['restaurant.pause'],
}

/** Minimum plan for keys the website gates on a tier (same minimums as the website pages/routes). */
const MIN_TIER: Partial<Record<MeCanKey, RestaurantTier>> = {
  guests_read: 'plus',
  guests_edit: 'plus',
  guests_vip: 'premium',
  guests_export: 'plus',
  insights_read: 'plus',
  insights_revenue: 'premium',
}

export type MeCan = Record<MeCanKey, boolean>

export type MeTab = 'today' | 'bookings' | 'orders' | 'tables' | 'menu' | 'settings'

export type MeSettingsRow =
  | 'account'
  | 'business'
  | 'hours'
  | 'floor'
  | 'booking'
  | 'ordering'
  | 'qr'
  | 'share'
  | 'notifications'
  | 'team'
  | 'payments'
  | 'billing'
  | 'privacy'
  | 'branding'
  | 'guests'
  | 'analytics'

export type MeCapabilities = {
  role: StaffRole
  kitchen_mode: boolean
  tabs: MeTab[]
  settings_rows: MeSettingsRow[]
  can: MeCan
  locked_by_tier: MeCanKey[]
}

function allowed(role: StaffRole, actions: readonly DashboardAction[]): boolean {
  return actions.every((a) => can(role, a))
}

export function computeCapabilities(role: StaffRole, tier: RestaurantTier): MeCapabilities {
  const keys = Object.keys(ACTIONS) as MeCanKey[]
  const meCan = {} as MeCan
  const locked: MeCanKey[] = []
  for (const key of keys) {
    const roleOk = allowed(role, ACTIONS[key])
    const min = MIN_TIER[key]
    const tierOk = min === undefined || tierAtLeast(tier, min)
    meCan[key] = roleOk && tierOk
    if (roleOk && !tierOk) locked.push(key)
  }

  // Tabs: same visibility the website nav uses (role-based, never tier-based).
  const tabs: MeTab[] = []
  if (can(role, 'today.read')) tabs.push('today')
  if (can(role, 'booking.read')) tabs.push('bookings')
  if (can(role, 'order.read')) tabs.push('orders')
  if (can(role, 'tab.read')) tabs.push('tables')
  if (can(role, 'menu.read')) tabs.push('menu')
  tabs.push('settings') // every role has at least its own account

  // Settings rows: role-based. A row whose feature is plan-gated stays listed;
  // the app shows an upgrade note using `locked_by_tier` instead of hiding it.
  const rows: Array<[MeSettingsRow, boolean]> = [
    ['account', can(role, 'account.self_edit')],
    ['business', can(role, 'settings.business.edit')],
    ['hours', can(role, 'settings.hours.edit')],
    ['floor', can(role, 'settings.floor.edit')],
    ['booking', can(role, 'settings.booking.edit')],
    ['ordering', can(role, 'settings.ordering.edit')],
    ['qr', can(role, 'settings.qr.edit')],
    ['share', canViewPath(role, '/dashboard/share')],
    ['notifications', can(role, 'settings.notifications.edit')],
    ['team', can(role, 'settings.staff.invite')],
    ['payments', can(role, 'settings.payments.reconnect')],
    ['billing', can(role, 'settings.billing.change_tier')],
    ['privacy', can(role, 'settings.privacy.act')],
    ['branding', can(role, 'settings.branding.edit')],
    ['guests', can(role, 'guests.read')],
    ['analytics', can(role, 'insights.read')],
  ]

  return {
    role,
    kitchen_mode: role === 'kitchen',
    tabs,
    settings_rows: rows.filter(([, ok]) => ok).map(([row]) => row),
    can: meCan,
    locked_by_tier: locked,
  }
}
