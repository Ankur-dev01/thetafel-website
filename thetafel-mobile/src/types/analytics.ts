// Types mirror the website shapes verbatim (lib/dashboard/insights/compute.ts
// + lib/dashboard/insights/queries.ts). The one shape that differs is
// RevenueDims — the website holds four Maps; the API already converts them
// into the website's own JSON-ready `RevenueSplit[]` structures via
// revenueByTable / revenueByCategory, so the mobile types only need those.

export const LEAD_BUCKETS = ['same_day', 'd1_2', 'd3_7', 'd8_30', 'd30_plus'] as const;
export type LeadBucket = (typeof LEAD_BUCKETS)[number];

export const PARTY_BUCKETS = ['1', '2', '3', '4', '5', '6', '7_8', '9_plus'] as const;
export type PartyBucket = (typeof PARTY_BUCKETS)[number];

export type RangePreset = '7' | '30' | '90' | 'custom';
export type InsightRange = {
  from: string; // YYYY-MM-DD (inclusive)
  to: string; // YYYY-MM-DD (inclusive)
  days: number;
  preset: RangePreset;
};

export type OccupancyDay = { date: string; bookings: number; covers: number };
export type Occupancy = {
  days: OccupancyDay[];
  totalBookings: number;
  totalCovers: number;
  busiestWeekday: number | null; // 0=Sun…6=Sat
};

export type RateStat = {
  total: number;
  cancelled: number;
  cancellationRate: number | null;
  noShows: number;
  noShowRate: number | null;
};

export type Patterns = {
  lead: Record<LeadBucket, number>;
  leadTotal: number;
  party: Record<PartyBucket, number>;
  partyTotal: number;
  current: RateStat;
  previous: RateStat | null;
};

export type OrdersSummary = {
  qr: number;
  takeaway: number;
  total: number;
  averageOrderValueCents: number | null;
  paidOrders: number;
  hours: number[]; // length 24
  busiestHour: number | null;
};

export type DishRow = { key: string; name: string; quantity: number };
export type TopDishes = { top: DishRow[]; bottom: DishRow[]; distinct: number };

export type RevenueDay = {
  date: string;
  ordersGrossCents: number;
  ordersVatCents: number;
  depositsCents: number;
};
export type Revenue = {
  days: RevenueDay[];
  ordersGrossCents: number;
  ordersVatCents: number;
  ordersNetCents: number;
  depositsCents: number;
  totalInclCents: number;
};

export type RevenueSplit = { key: string; label: string; cents: number };
export type RevenueBreakdown = {
  perTable: RevenueSplit[];
  perZone: RevenueSplit[];
  perCategory: RevenueSplit[];
};

export type NoShowCost = {
  noShows: number;
  noShowCovers: number;
  avgSpendPerCoverCents: number | null;
  estimateCents: number | null;
};

// ── Envelope returned by GET /api/dashboard/analytics ─────────────────────
// Premium-only fields are absent (not null) for Plus tenants, matching the
// website's "Revenue locked" branch exactly.
export type AnalyticsResponse = {
  ok: true;
  isPremium: boolean;
  range: InsightRange;
  occupancy: Occupancy;
  patterns: Patterns;
  orders: OrdersSummary;
  dishes: TopDishes;
  revenue?: Revenue;
  revenueBreakdown?: RevenueBreakdown;
  noShowCost?: NoShowCost;
};
