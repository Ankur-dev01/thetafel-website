// Thin fetch wrapper for the Tafel dashboard API.
//
// Every request:
//   - Reads a fresh access token via `supabase.auth.getSession()` (the SDK
//     refreshes when needed; we never read from stale state).
//   - Sends `Authorization: Bearer <token>` — the website's SSR helper
//     accepts this alongside cookies (Option A, Phase 5A pre-check).
//   - Never logs or surfaces the token, even in errors.
//
// On 401 we only hand off to the existing auth store's `signOut()` when
// the LOCAL Supabase session is genuinely absent. If a local session is
// still present, the 401 is a request-level failure (mis-deploy, RLS,
// clock skew, revoked-then-refreshed race) — we surface it as a
// TafelApiError and let the caller decide. This prevents a single bad
// endpoint from nuking a valid session, and matches the rule "don't build
// a second auth system in this layer" — the store still owns sign-out.

import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';

import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/state/authStore';

// Static process.env.EXPO_PUBLIC_* access is required so Metro can inline the
// value at bundle time — a dynamic process.env[key] read cannot be statically
// analyzed and leaves the value undefined in built binaries.
function fromExtra(key: string): string | undefined {
  const v = (Constants.expoConfig?.extra as Record<string, unknown> | undefined)?.[key];
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

// Base URL is REQUIRED (PRD §24). We never fall back silently — a missing
// value is loud so ops sees it during verification.
const RAW_BASE_URL =
  (process.env.EXPO_PUBLIC_API_BASE_URL &&
  process.env.EXPO_PUBLIC_API_BASE_URL.length > 0
    ? process.env.EXPO_PUBLIC_API_BASE_URL
    : undefined) ?? fromExtra('EXPO_PUBLIC_API_BASE_URL');

function getBaseUrl(): string {
  if (!RAW_BASE_URL) {
    throw new TafelApiError(
      'CONFIG',
      'EXPO_PUBLIC_API_BASE_URL is not set. Add it to thetafel-mobile/.env.local (e.g. `EXPO_PUBLIC_API_BASE_URL=https://www.thetafel.nl` — always use www, never the apex) and restart the dev server.',
      0,
    );
  }
  return RAW_BASE_URL.replace(/\/+$/, '');
}

// ── Errors ─────────────────────────────────────────────────────────────────
export type TafelApiErrorKind =
  | 'CONFIG'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  // NETWORK = the device is offline (NetInfo says so). UNREACHABLE = the
  // device is online but the request never got an HTTP answer (server down,
  // TLS/DNS failure, connection dropped by an edge proxy). APP-12: these used
  // to be one kind, so every failure read "network error".
  | 'NETWORK'
  | 'UNREACHABLE'
  | 'PARSE'
  | 'SERVER'
  | 'UNKNOWN';

export class TafelApiError extends Error {
  readonly kind: TafelApiErrorKind;
  readonly status: number;
  readonly code: string | null;
  readonly details?: unknown;

  constructor(
    kind: TafelApiErrorKind,
    message: string,
    status: number,
    details?: unknown,
    code?: string | null,
  ) {
    super(message);
    this.name = 'TafelApiError';
    this.kind = kind;
    this.status = status;
    this.code = code ?? null;
    this.details = details;
  }
}

// ── Options ────────────────────────────────────────────────────────────────
export type TafelRequestInit = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  // For endpoints that are safe to call without a session (rare — the
  // dashboard surface is not). Off by default.
  allowUnauthenticated?: boolean;
};

// A request on a stalled connection never fails by itself, so a screen would
// say "loading" forever. Reads give up sooner than saves; photos get longest.
const READ_TIMEOUT_MS = 20_000;
const WRITE_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 90_000;
// The SDK itself refreshes from 90 s before the end.
const TOKEN_MARGIN_MS = 2 * 60_000;

// ── Internals ──────────────────────────────────────────────────────────────
async function getAccessToken(): Promise<string | null> {
  // The session in memory, while it is clearly still valid. The SDK reads and
  // decrypts secure storage on every call, one caller at a time, which held up
  // every request on a phone. The auth listener keeps this copy current.
  const current = useAuthStore.getState().session;
  if (current?.expires_at && current.expires_at * 1000 - Date.now() > TOKEN_MARGIN_MS) {
    return current.access_token;
  }
  // Otherwise ask the SDK: it refreshes the token when needed. Falls back to
  // null when signed out.
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

function buildQueryString(query: TafelRequestInit['query']): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.append(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

function kindForStatus(status: number): TafelApiErrorKind {
  if (status === 401) return 'UNAUTHENTICATED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 429) return 'RATE_LIMITED';
  if (status >= 500) return 'SERVER';
  return 'UNKNOWN';
}

async function parseErrorBody(
  res: Response,
): Promise<{ code: string | null; message: string | null; details?: unknown } | null> {
  // Contract §3: the server ships TWO error shapes today.
  //   Shape A (older routes):  { "error": "not_authenticated" }
  //   Shape B (newer routes):  { "ok": false, "code": "forbidden", "message": "…" }
  // We normalise both — code = body.code ?? body.error — and also tolerate
  // a non-JSON body (e.g. an HTML 404 for an unknown path) by returning null.
  try {
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) return null;
    const json = (await res.json()) as
      | { error?: unknown; code?: unknown; message?: unknown; details?: unknown }
      | null;
    if (json && typeof json === 'object') {
      const rawCode = typeof json.code === 'string' ? json.code : undefined;
      const rawError = typeof json.error === 'string' ? json.error : undefined;
      const code = rawCode ?? rawError ?? null;
      const message = typeof json.message === 'string' ? json.message : null;
      return { code, message, details: json.details };
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Classifies a fetch that threw (no HTTP response at all). "Offline" only
 * when the device really has no connection; otherwise the server or the
 * path to it failed. Shared with the direct Storage upload in api/menu.ts.
 */
export async function transportError(err: unknown): Promise<TafelApiError> {
  if (err instanceof Error && err.name === 'AbortError') {
    return new TafelApiError('UNKNOWN', 'Request cancelled.', 0, undefined, 'aborted');
  }
  let offline = false;
  try {
    const state = await NetInfo.fetch();
    offline = state.isConnected === false || state.isInternetReachable === false;
  } catch {
    offline = false;
  }
  return offline
    ? new TafelApiError('NETWORK', 'You are offline.', 0, undefined, 'offline')
    : new TafelApiError('UNREACHABLE', 'Could not reach the server.', 0, undefined, 'unreachable');
}

// ── Public request helpers ─────────────────────────────────────────────────
export async function apiRequest<T = unknown>(
  path: string,
  init: TafelRequestInit = {},
): Promise<T> {
  const {
    method = 'GET',
    query,
    body,
    headers: extraHeaders,
    signal,
    allowUnauthenticated = false,
  } = init;

  const baseUrl = getBaseUrl();
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}${buildQueryString(query)}`;

  const token = await getAccessToken();
  // Still signed in, but the token could not be renewed: that is a connection
  // problem, not an ended session (the store has no session then).
  if (!token && !allowUnauthenticated && useAuthStore.getState().session) {
    throw await transportError(new Error('token refresh failed'));
  }
  if (!token && !allowUnauthenticated) {
    throw new TafelApiError(
      'UNAUTHENTICATED',
      'No active session. Sign in and try again.',
      401,
    );
  }

  // Detect FormData bodies (multipart uploads such as menu-photo upload).
  // The runtime must set the multipart boundary itself, so we must NOT send
  // `Content-Type: application/json` and must NOT JSON.stringify the body.
  const isFormData =
    typeof FormData !== 'undefined' && body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(body !== undefined && !isFormData
      ? { 'Content-Type': 'application/json' }
      : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extraHeaders,
  };

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(
    () => {
      timedOut = true;
      controller.abort();
    },
    isFormData ? UPLOAD_TIMEOUT_MS : method === 'GET' ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS,
  );
  const abortFromCaller = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abortFromCaller);

  let response: Response;
  let okText = '';
  try {
    response = await fetch(url, {
      method,
      headers,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? (body as FormData)
            : JSON.stringify(body),
      signal: controller.signal,
    });
    // The body can stall as well, so it is read under the same limit.
    if (response.ok) okText = await response.text();
  } catch (err) {
    // Network / DNS / abort. We never surface the token here. Running out of
    // time is a connection failure, not a cancelled request.
    throw await transportError(timedOut ? new Error('timeout') : err);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abortFromCaller);
  }

  if (response.ok) {
    // 204 or empty body → return null-ish
    if (!okText) return undefined as unknown as T;
    try {
      return JSON.parse(okText) as T;
    } catch {
      throw new TafelApiError(
        'PARSE',
        'Response was not valid JSON.',
        response.status,
      );
    }
  }

  // Error branch — normalise but preserve the server shape.
  const parsed = await parseErrorBody(response);
  const kind = kindForStatus(response.status);
  const code = parsed?.code ?? null;
  const message =
    parsed?.message ??
    parsed?.code ??
    (kind === 'UNAUTHENTICATED'
      ? 'Your session has expired. Please sign in again.'
      : kind === 'FORBIDDEN'
        ? "You don't have access to this resource."
        : kind === 'RATE_LIMITED'
          ? 'Too many requests. Please slow down.'
          : kind === 'SERVER'
            ? 'The server had a problem. Please try again.'
            : `Request failed (${response.status}).`);

  if (kind === 'UNAUTHENTICATED') {
    // Only sign the user out when the local Supabase session is genuinely
    // gone. If the SDK still has a session, this 401 is a request-level
    // failure — deployment lag, RLS/role mismatch, clock skew, revoked-
    // then-refreshed race — and forcibly clearing a valid session would
    // punish the user for a server-side problem. Let the caller handle
    // the error like any other status.
    let localSessionPresent = false;
    try {
      const { data } = await supabase.auth.getSession();
      localSessionPresent = !!data.session?.access_token;
    } catch {
      // Treat inspection failure as "no session" — safer default.
      localSessionPresent = false;
    }
    if (!localSessionPresent) {
      void useAuthStore.getState().signOut();
    } else {
      // APP-12: a session revoked on the server (password change, sign-out
      // everywhere) left the app stuck on 401s with no way back to login.
      // Try one refresh; if the refresh token is dead too, sign out.
      void refreshOrSignOut();
    }
  }

  // Deactivated branch (contract §3): any endpoint can answer
  // `403 not_staff` (older routes) or `404 restaurant_not_found` (newer
  // routes) when the caller's active staff membership is gone. Both mean
  // the same thing: sign out. Caller gets the TafelApiError the same way;
  // the AuthGate's sign-out listener surfaces the deactivated message.
  if (code === 'not_staff' || code === 'restaurant_not_found') {
    void useAuthStore.getState().signOut();
  }

  throw new TafelApiError(kind, message, response.status, parsed?.details, code);
}

export const api = {
  get: <T>(path: string, init?: Omit<TafelRequestInit, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...init, method: 'GET' }),
  post: <T>(path: string, body?: unknown, init?: Omit<TafelRequestInit, 'method'>) =>
    apiRequest<T>(path, { ...init, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, init?: Omit<TafelRequestInit, 'method'>) =>
    apiRequest<T>(path, { ...init, method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown, init?: Omit<TafelRequestInit, 'method'>) =>
    apiRequest<T>(path, { ...init, method: 'PUT', body }),
  delete: <T>(path: string, init?: Omit<TafelRequestInit, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...init, method: 'DELETE' }),
} as const;

// Convenience for verification / debugging: is the client configured to
// reach the dashboard API? Never returns the URL to the caller.
export function isApiConfigured(): boolean {
  return !!RAW_BASE_URL;
}

// One refresh at a time, and at most once a minute: a screen fires several
// requests in parallel and each 401 lands here.
let refreshInFlight: Promise<void> | null = null;
let lastRefreshAt = 0;
function refreshOrSignOut(): Promise<void> {
  if (refreshInFlight) return refreshInFlight;
  if (Date.now() - lastRefreshAt < 60_000) return Promise.resolve();
  lastRefreshAt = Date.now();
  refreshInFlight = (async () => {
    try {
      const { data, error } = await supabase.auth.refreshSession();
      // Only a definite rejection signs out; a network/5xx failure keeps the session.
      const transient =
        !!error && (error.name === 'AuthRetryableFetchError' || !error.status || error.status >= 500);
      if (transient) return;
      if (error || !data.session) await useAuthStore.getState().signOut();
    } catch {
      // Network trouble: keep the session; the next 401 after the cooldown retries.
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}
