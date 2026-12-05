// Share hook.
//
// Reads the restaurant's public `slug` from /api/dashboard/health (the
// approved Phase 10 backend change). Derives the venue URL. Falls back to a
// clearly-fake fixture slug in __DEV__ when the health call fails, so the
// UI can be exercised while backend deploy is pending. Never uses the
// fixture outside __DEV__.

import { useCallback, useEffect, useState } from 'react';

import { getHealth, TafelApiError } from '@/api';
import { useMeStore } from '@/state/meStore';

export const PUBLIC_ORIGIN = 'https://www.thetafel.nl';
export const FIXTURE_SLUG = 'fixture-dev-only';

export type ShareSource = 'live' | 'fixture';

export type ShareState = {
  slug: string | null;
  venueUrl: string | null;
  /** Takeaway page link, or null when takeaway is off (or the server is too old to say). */
  takeawayUrl: string | null;
  loading: boolean;
  error: TafelApiError | null;
  source: ShareSource | null;
  refresh: () => Promise<void>;
};

// Origin for guest-facing links. Prefers the restaurant's `public_origin`
// from /me (contract §4), then EXPO_PUBLIC_API_BASE_URL, then the www apex —
// never the bare apex. Same precedence as `bookingPublicUrlFor` below.
function resolvePublicOrigin(): string {
  return (
    useMeStore.getState().data?.restaurant.public_origin ||
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    PUBLIC_ORIGIN
  );
}

function venueUrlFor(slug: string): string {
  return `${resolvePublicOrigin()}/r/${slug}`;
}

/** Build the public booking confirmation URL.
 *
 * The confirmed page accepts `?ref=<booking_ref>` without a magic-link token
 * (idempotent replay path); no PII is exposed on that path. Safe to display
 * / share from the dashboard-side booking detail.
 *
 * The origin comes from `me.restaurant.public_origin` (contract §4) when
 * available; falls back to `EXPO_PUBLIC_API_BASE_URL` and then the
 * hard-coded www origin so a cold-start share still works. The locale
 * segment follows the app language (nl default, en only when the user
 * has chosen English or /me returned `user.language === 'en'`).
 */
export function bookingPublicUrlFor(slug: string, bookingRef: string): string {
  // Dynamic require to avoid a module-load cycle with the api/me module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useMeStore } = require('@/state/meStore') as typeof import('@/state/meStore');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { getLocale } = require('@/i18n') as typeof import('@/i18n');
  const me = useMeStore.getState().data;
  const origin =
    me?.restaurant.public_origin ||
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    'https://www.thetafel.nl';
  const locale = getLocale();
  return `${origin}/${locale}/r/${encodeURIComponent(slug)}/book/confirmed?ref=${encodeURIComponent(bookingRef)}`;
}

export function useShare(): ShareState {
  const [slug, setSlug] = useState<string | null>(null);
  const [takeawayOn, setTakeawayOn] = useState(false);
  const [source, setSource] = useState<ShareSource | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<TafelApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getHealth();
      const resolved = typeof res?.slug === 'string' && res.slug.length > 0 ? res.slug : null;
      if (resolved) {
        setSlug(resolved);
        setTakeawayOn(res?.services?.takeaway === true);
        setSource('live');
      } else {
        // Endpoint reachable but slug not yet on the response (backend
        // change not deployed) → treat as unavailable, allow dev fixture.
        throw new TafelApiError('SERVER', 'Slug not available yet.', 200);
      }
    } catch (err) {
      const apiErr =
        err instanceof TafelApiError
          ? err
          : new TafelApiError('UNKNOWN', String(err), 0);
      const canFallback =
        apiErr.kind === 'UNAUTHENTICATED' ||
        apiErr.kind === 'NOT_FOUND' ||
        apiErr.kind === 'SERVER';
      if (__DEV__ && canFallback) {
        setSlug(FIXTURE_SLUG);
        setSource('fixture');
        setError(null);
      } else {
        setSlug(null);
        setSource(null);
        setError(apiErr);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Fire the initial fetch on mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return {
    slug,
    venueUrl: slug ? venueUrlFor(slug) : null,
    takeawayUrl: slug && takeawayOn ? `${venueUrlFor(slug)}/order` : null,
    loading,
    error,
    source,
    refresh: load,
  };
}
