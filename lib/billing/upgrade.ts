/**
 * Plan upgrades from the dashboard (Settings → Abonnement). Pure helpers; the
 * Mollie and DB work lives in app/api/dashboard/billing/upgrade/route.ts and,
 * for the paid first month, in the Mollie webhook.
 *
 * Rules (Ankur, Dec 2026):
 *  - Upgrades only. Downgrades go through support for now.
 *  - Plus → Premium with a running Mollie subscription: switch immediately,
 *    the new price applies from the next monthly charge (no prorated charge).
 *    During the trial the trial end stays the first charge date.
 *  - Starter (or no plan yet) → Plus/Premium: no trial. The owner pays the
 *    first month at checkout (that payment also sets up the mandate); monthly
 *    billing starts one month later.
 */

import type { SubscriptionTier } from '@/lib/pricing/subscription'

const RANK: Record<SubscriptionTier, number> = { starter: 0, plus: 1, premium: 2 }

export function isUpgrade(from: SubscriptionTier, to: SubscriptionTier): boolean {
  return RANK[to] > RANK[from]
}

export function parseUpgradeTier(raw: unknown): 'plus' | 'premium' | null {
  return raw === 'plus' || raw === 'premium' ? raw : null
}

export type UpgradeSubRow = {
  tier: SubscriptionTier
  status: string
  cancelled_at: string | null
  mollie_subscription_id: string | null
  mollie_customer_id: string | null
}

export type UpgradePath =
  | { kind: 'switch' } // existing Mollie subscription: change amount, then the row
  | { kind: 'checkout' } // no Mollie subscription: pay the first month at Mollie
  | { kind: 'refused'; code: 'not_an_upgrade' | 'cancelled' | 'payment_issue' }

/** Which way an upgrade to `to` has to go for the current row (null = no row = Starter). */
export function planUpgrade(row: UpgradeSubRow | null, to: 'plus' | 'premium'): UpgradePath {
  const from: SubscriptionTier = row && row.status !== 'cancelled' ? row.tier : 'starter'
  if (!isUpgrade(from, to)) return { kind: 'refused', code: 'not_an_upgrade' }
  if (row?.cancelled_at && row.status !== 'cancelled') return { kind: 'refused', code: 'cancelled' }
  if (row && (row.status === 'past_due' || row.status === 'suspended')) return { kind: 'refused', code: 'payment_issue' }
  if (row && row.status !== 'cancelled' && row.mollie_subscription_id && row.mollie_customer_id) return { kind: 'switch' }
  return { kind: 'checkout' }
}

/**
 * The civil date one calendar month after `civil` (YYYY-MM-DD), clamped to the
 * last day of a shorter month (31 Jan → 28/29 Feb). First recurring charge
 * after a paid first month.
 */
export function addOneMonth(civil: string): string {
  const [y, m, d] = civil.split('-').map(Number)
  const ny = m === 12 ? y + 1 : y
  const nm = m === 12 ? 1 : m + 1
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate()
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`
}

/** Mollie metadata marker for a dashboard upgrade's first-month payment. */
export const UPGRADE_METADATA_FLAG = 'dashboard_upgrade'

export type UpgradeMetadata = {
  dashboard_upgrade: true
  restaurant_id: string
  our_payment_id: string
  tier: 'plus' | 'premium'
  monthly_cents: number
}

export function readUpgradeMetadata(meta: unknown): UpgradeMetadata | null {
  if (!meta || typeof meta !== 'object') return null
  const m = meta as Record<string, unknown>
  if (m[UPGRADE_METADATA_FLAG] !== true) return null
  const tier = parseUpgradeTier(m.tier)
  const cents = typeof m.monthly_cents === 'number' ? m.monthly_cents : Number(m.monthly_cents)
  if (!tier || !Number.isInteger(cents) || cents <= 0) return null
  return {
    dashboard_upgrade: true,
    restaurant_id: String(m.restaurant_id ?? ''),
    our_payment_id: String(m.our_payment_id ?? ''),
    tier,
    monthly_cents: cents,
  }
}
