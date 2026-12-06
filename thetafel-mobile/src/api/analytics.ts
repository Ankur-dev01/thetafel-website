// Typed wrapper for GET /api/dashboard/analytics.
// Contract mirrors the website route added at
// thetafel-website-main/app/api/dashboard/analytics/route.ts (and the Analytics
// RSC it wraps). No new endpoints.

import { api } from './client';
import type { AnalyticsResponse, RangePreset } from '@/types/analytics';

export type AnalyticsQuery = {
  // Only '7' | '30' | '90' are driven from the mobile UI in v1. The server's
  // `parseRange` still accepts `custom` + from/to for parity; those fields
  // are passed through so a future custom-range UI needs no API change.
  range?: Exclude<RangePreset, 'custom'> | 'custom';
  from?: string;
  to?: string;
  /** App language, so dish and category names come back in English when the app is. */
  locale?: 'nl' | 'en';
};

export function getAnalytics(opts: AnalyticsQuery = {}): Promise<AnalyticsResponse> {
  return api.get<AnalyticsResponse>('/api/dashboard/analytics', {
    query: {
      range: opts.range,
      from: opts.range === 'custom' ? opts.from : undefined,
      to: opts.range === 'custom' ? opts.to : undefined,
      locale: opts.locale === 'en' ? 'en' : undefined,
    },
  });
}
