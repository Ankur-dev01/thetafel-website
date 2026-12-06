'use client';

// lib/dashboard/actions/tabActions.ts
//
// Client wrapper around D3.4's tab close route. Same shape as
// orderActions.ts: POST, never trusts an optimistic local update,
// router.refresh() wrapped in startTransition on success, plus
// requestDashboardRefresh() so the polled Tabs/Orders lists re-fetch at once
// instead of on their next 30s poll. `pending` covers the request only (not
// the background server re-render) and is shared across both actions so a
// pending settle/write-off can't be interrupted by the other.

import { useTransition, useState } from 'react';
import { useRouter } from 'next/navigation';
import { requestDashboardRefresh } from '@/lib/dashboard/liveRefresh';

export type TabActionResult = { ok: true } | { ok: false; code: string; message?: string };

export function useTabActions(tabId: string) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post(body: unknown): Promise<TabActionResult> {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/dashboard/tabs/${tabId}/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        requestDashboardRefresh();
        startTransition(() => {
          router.refresh();
        });
        return { ok: true };
      }
      const json = await res.json().catch(() => ({ error: 'unknown_error' }));
      const code = json.error ?? 'unknown_error';
      setError(code);
      return { ok: false, code, message: json.message };
    } finally {
      setSubmitting(false);
    }
  }

  async function closeTabPaidAtTable(): Promise<TabActionResult> {
    return post({ settlement: 'paid_at_table' });
  }

  async function writeOffTab(reason: string): Promise<TabActionResult> {
    return post({ settlement: 'written_off', reason });
  }

  return { closeTabPaidAtTable, writeOffTab, pending: submitting, error };
}
