/**
 * Pure rules for owner self-service account deletion (LAUNCH-4 U2). No database access — the
 * orchestration lives in deleteRestaurantAccount.ts. Unit-tested in tests/e2e/unit/account-deletion.spec.ts.
 */
import { can } from '@/lib/dashboard/permissions'
import type { StaffRole } from '@/lib/dashboard/permissions'

/** Things the owner must resolve in the dashboard before the account can be deleted. */
export type DeletionBlocker = 'upcoming_paid_deposit' | 'open_tab' | 'paid_order_open'

export type DeletionBlockerCounts = {
  /** Upcoming (pending/confirmed, slot in the future) bookings whose deposit is paid. */
  upcomingPaidDepositBookings: number
  /** Tabs with status 'open'. */
  openTabs: number
  /** Orders paid online that are neither completed, cancelled nor refunded. */
  paidOpenOrders: number
}

export function deletionBlockers(c: DeletionBlockerCounts): DeletionBlocker[] {
  const out: DeletionBlocker[] = []
  if (c.upcomingPaidDepositBookings > 0) out.push('upcoming_paid_deposit')
  if (c.openTabs > 0) out.push('open_tab')
  if (c.paidOpenOrders > 0) out.push('paid_order_open')
  return out
}

/** Only the owner may delete the restaurant account. */
export function canDeleteAccount(role: StaffRole | null | undefined): boolean {
  return !!role && can(role, 'account.delete')
}

function normaliseName(s: string): string {
  return s.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('nl-NL')
}

/**
 * The owner types the restaurant name to confirm. Forgiving about case and extra spaces, nothing else.
 * An empty restaurant name can never be confirmed.
 */
export function confirmationMatches(typed: unknown, restaurantName: string | null | undefined): boolean {
  if (typeof typed !== 'string' || !restaurantName) return false
  const expected = normaliseName(restaurantName)
  return expected.length > 0 && normaliseName(typed) === expected
}

export type LoginCandidate = {
  userId: string
  /** Active memberships at OTHER (non-deleted) restaurants. */
  otherRestaurantMemberships: number
  isPlatformAdmin: boolean
}

export type LoginDecision = { userId: string; delete: boolean; reason: 'deleted' | 'other_restaurant' | 'platform_admin' }

/**
 * Which login accounts to delete: the owner's and every staff login of this restaurant, EXCEPT a login
 * that still belongs to another restaurant (it would orphan that restaurant) or a platform admin.
 */
export function decideLoginDeletion(candidates: LoginCandidate[]): LoginDecision[] {
  const seen = new Set<string>()
  const out: LoginDecision[] = []
  for (const c of candidates) {
    if (seen.has(c.userId)) continue
    seen.add(c.userId)
    if (c.isPlatformAdmin) out.push({ userId: c.userId, delete: false, reason: 'platform_admin' })
    else if (c.otherRestaurantMemberships > 0) out.push({ userId: c.userId, delete: false, reason: 'other_restaurant' })
    else out.push({ userId: c.userId, delete: true, reason: 'deleted' })
  }
  return out
}

/** Restaurant-row fields with the owner's personal data, cleared on deletion. Business identity
 *  (name, KVK, VAT, address, contact_email) is KEPT: invoices are rendered from the restaurant row at
 *  download time and store no snapshot of their own. */
export const OWNER_PERSONAL_FIELDS_CLEARED = { director_name: null, contact_phone: null } as const

/** All Mollie connection fields, cleared together. */
export const MOLLIE_CONNECTION_CLEARED = {
  mollie_access_token: null,
  mollie_refresh_token: null,
  mollie_token_expires_at: null,
  mollie_organization_id: null,
  mollie_status: 'not_started',
} as const
