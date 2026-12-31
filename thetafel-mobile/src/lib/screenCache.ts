// What each screen showed last, so it can show that again right away while it
// asks the server for the current state.
//
// Every data hook used to start empty: opening a tab, a booking or a guest
// always meant a loading screen until the server answered. A hook now starts
// from the copy here and refreshes silently. `warmScreens` (hooks/
// useWarmScreens.ts) fills the main tabs before they are opened.
//
// In memory only: these payloads hold guest names and phone numbers, which
// must not end up in the phone's storage or its cloud backup. Cleared on
// sign-out (AuthGate).

export type CachedScreen<T> = { data: T; fetchedAt: Date };

/** Days, bookings and guests each take an entry: drop the oldest beyond this. */
const MAX_ENTRIES = 80;

const entries = new Map<string, CachedScreen<unknown>>();
// A request that started before sign-out must not put its answer back.
let generation = 0;

export function readScreen<T>(key: string | null): CachedScreen<T> | null {
  if (key === null) return null;
  return (entries.get(key) as CachedScreen<T> | undefined) ?? null;
}

export function writeScreen<T>(key: string, data: T, startedIn: number = generation): void {
  if (startedIn !== generation) return;
  entries.delete(key); // re-insert at the end, so the oldest is always first
  entries.set(key, { data, fetchedAt: new Date() });
  if (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest !== undefined) entries.delete(oldest);
  }
}

/** Newest first: the first hit in any entry whose key starts with `prefix`. */
export function findInScreens<T, R>(prefix: string, pick: (data: T) => R | undefined): R | null {
  for (const [key, entry] of [...entries].reverse()) {
    if (!key.startsWith(prefix)) continue;
    const hit = pick(entry.data as T);
    if (hit !== undefined) return hit;
  }
  return null;
}

export function dropScreen(key: string): void {
  entries.delete(key);
}

export function clearScreens(): void {
  generation++;
  entries.clear();
}

/** Take this before a request; pass it to writeScreen when the answer lands. */
export function screenGeneration(): number {
  return generation;
}

/** Every entry under this prefix has a `bookings` array of full booking rows. */
export const BOOKINGS_PREFIX = 'bookings:';

export const screenKeys = {
  today: 'today',
  orders: 'orders',
  tabs: 'tabs',
  tables: 'tables',
  bookingsDay: (civilDate: string) => `${BOOKINGS_PREFIX}${civilDate}`,
  bookingsList: (scope: string, status: string | null, query: string) =>
    `${BOOKINGS_PREFIX}list:${scope}:${status ?? ''}:${query}`,
  booking: (id: string) => `booking:${id}`,
  tab: (id: string) => `tab:${id}`,
  guests: 'guests',
  guest: (id: string) => `guest:${id}`,
  orderHistory: (civilDate: string) => `order-history:${civilDate}`,
  analytics: (range: string, locale: string) => `analytics:${range}:${locale}`,
} as const;
