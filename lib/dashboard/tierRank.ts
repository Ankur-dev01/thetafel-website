// Pure tier ordering (no server-only, no DB) — shared by lib/dashboard/tier.ts
// and the mobile capability map so the rank lives in exactly one place.

export type RestaurantTier = 'starter' | 'plus' | 'premium'

const RANK: Record<RestaurantTier, number> = { starter: 0, plus: 1, premium: 2 }

export function tierAtLeast(tier: RestaurantTier, min: RestaurantTier): boolean {
  return RANK[tier] >= RANK[min]
}
