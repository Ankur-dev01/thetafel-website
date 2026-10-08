// Share hook.
//
// Reads the restaurant's public `slug` from /api/dashboard/health (the
// approved Phase 10 backend change). Derives the venue URL. Falls back to a
// clearly-fake fixture slug in __DEV__ when the health call fails, so the
// UI can be exercised while backend deploy is pending. Never uses the
// fixture outside __DEV__.

import { useCallback, useEffect, useState } from 'react';

import { getHealth, TafelApiError } from '@/api';

export const PUBLIC_ORIGIN = 'https://thetafel.nl';
export const FIXTURE_SLUG = 'fixture-dev-only';

export type ShareSource = 'live' | 'fixture';

export type ShareState = {
  slug: string | null;
  venueUrl: string | null;
  /** Real restaurant display_name from the authenticated health response.
   *  Null until the backend returns a value (or when running on the dev
   *  fixture). Never a hardcoded brand name. */
  displayName: string | null;
  loading: boolean;
  error: TafelApiError | null;
  source: ShareSource | null;
  refresh: () => Promise<void>;
};

function venueUrlFor(slug: string): string {
  return `${PUBLIC_ORIGIN}/r/${slug}`;
}

/** Build the public booking confirmation URL. The confirmed page accepts
 *  `?ref=<booking_ref>` without a magic-link token (idempotent replay path);
 *  no PII is exposed on that path. Safe to display / share from the
 *  dashboard-side booking detail. */
export function bookingPublicUrlFor(slug: string, bookingRef: string): string {
  return `${PUBLIC_ORIGIN}/en/r/${encodeURIComponent(slug)}/book/confirmed?ref=${encodeURIComponent(bookingRef)}`;
}

export function useShare(): ShareState {
  const [slug, setSlug] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [source, setSource] = useState<ShareSource | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<TafelApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getHealth();
      const resolved = typeof res?.slug === 'string' && res.slug.length > 0 ? res.slug : null;
      const resolvedName =
        typeof res?.display_name === 'string' && res.display_name.length > 0
          ? res.display_name
          : null;
      if (resolved) {
        setSlug(resolved);
        setDisplayName(resolvedName);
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
        setDisplayName(null);
        setSource('fixture');
        setError(null);
      } else {
        setSlug(null);
        setDisplayName(null);
        setSource(null);
        setError(apiErr);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return {
    slug,
    venueUrl: slug ? venueUrlFor(slug) : null,
    displayName,
    loading,
    error,
    source,
    refresh: load,
  };
}
