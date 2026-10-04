// Typed wrappers for /api/dashboard/guests/*.
// Contract mirrors thetafel-website-main exactly (lib/dashboard/guests/guests.ts
// + the five route files under app/api/dashboard/guests). No new endpoints.
//
// All reads require Plus+ (`guests.read`); note editing is owner/manager on
// Plus+; the VIP toggle is Premium only. CSV export stays web-only — it is
// deliberately not re-exported here.

import { api } from './client';

// ── Types mirroring the website response shapes ───────────────────────────
export type GuestRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  marketingConsent: boolean;
  marketingConsentAt: string | null;
  visits: number;
  lastVisit: string | null;
  spendCents: number;
  vip: boolean;
};

export type GuestHistoryItem =
  | {
      kind: 'booking';
      id: string;
      date: string;
      ref: string;
      status: string;
      partySize: number;
      depositKeptCents: number;
    }
  | {
      kind: 'order';
      id: string;
      date: string;
      ref: string;
      status: string;
      orderType: 'qr' | 'takeaway';
      totalCents: number;
      paid: boolean;
    };

export type GuestDetail = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  marketingConsent: boolean;
  marketingConsentAt: string | null;
  customerSince: string;
  visits: number;
  lastVisit: string | null;
  spend: { totalCents: number; ordersCents: number; depositsCents: number };
  note: string | null;
  noteUpdatedAt: string | null;
  vip: boolean;
  history: GuestHistoryItem[];
};

// Fixed on the server (lib/dashboard/guests/guests.ts: GUEST_PAGE_SIZE = 50).
export const GUEST_PAGE_SIZE = 50;
// Server-side upper bound. Enforced client-side so the UI can show length.
export const GUEST_NOTE_MAX = 2000;

export type GuestListPage = {
  ok: true;
  rows: GuestRow[];
  total: number;
  page: number;
  pageSize: number;
};

// ── Reads ─────────────────────────────────────────────────────────────────
export function getGuests(opts: { q?: string; page?: number } = {}): Promise<GuestListPage> {
  return api.get<GuestListPage>('/api/dashboard/guests', {
    query: {
      q: opts.q && opts.q.length > 0 ? opts.q : undefined,
      page: opts.page && opts.page > 1 ? opts.page : undefined,
    },
  });
}

export function getGuestDetail(id: string): Promise<{ ok: true; guest: GuestDetail }> {
  return api.get<{ ok: true; guest: GuestDetail }>(
    `/api/dashboard/guests/${encodeURIComponent(id)}`,
  );
}

// ── Writes ────────────────────────────────────────────────────────────────
export type GuestNoteResult = { ok: true; note: string | null; updatedAt: string };

export function setGuestNote(id: string, note: string): Promise<GuestNoteResult> {
  return api.post<GuestNoteResult>(
    `/api/dashboard/guests/${encodeURIComponent(id)}/note`,
    { note },
  );
}

export type GuestVipResult = { ok: true; vip: boolean };

export function setGuestVip(id: string, vip: boolean): Promise<GuestVipResult> {
  return api.post<GuestVipResult>(
    `/api/dashboard/guests/${encodeURIComponent(id)}/vip`,
    { vip },
  );
}
