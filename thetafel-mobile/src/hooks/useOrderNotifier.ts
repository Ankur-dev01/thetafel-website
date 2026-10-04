// Watches OrdersPayload.server_max_created_at across polls and fires a
// visible toast when a new order comes in. Silent for existing orders,
// silent on the very first payload, and silent while the fixture is in use
// (fixture data is stable — a "new" order there would be misleading).
//
// Phase 13: also fires a haptic + a local-notification chime (OS default
// sound — no bundled audio asset exists yet, see src/lib/notifications.ts),
// each gated on the user's saved preference. Real push (delivery while
// backgrounded) is not implemented — this only fires while the poll that
// drives `data` is actually running, i.e. app foregrounded.

import { useEffect, useRef } from 'react';

import { useToast } from '@/components/composite';
import { useNotificationPrefs } from '@/hooks/useNotificationPrefs';
import { haptics } from '@/lib/haptics';
import type { OrdersPayload } from '@/lib/orders/types';
import { playChime } from '@/lib/notifications';

type Options = {
  source: 'live' | 'fixture' | null;
};

export function useOrderNotifier(
  data: OrdersPayload | null,
  { source }: Options,
): void {
  const toast = useToast();
  const { chimeEnabled, hapticsEnabled } = useNotificationPrefs();
  const lastSeen = useRef<string | null>(null);
  const primed = useRef(false);
  const chimeEnabledRef = useRef(chimeEnabled);
  const hapticsEnabledRef = useRef(hapticsEnabled);

  // Refs are written outside render (here, in their own effect) so the main
  // watcher effect below can read the latest preference without needing
  // chimeEnabled/hapticsEnabled in its own dependency array.
  useEffect(() => {
    chimeEnabledRef.current = chimeEnabled;
    hapticsEnabledRef.current = hapticsEnabled;
  }, [chimeEnabled, hapticsEnabled]);

  useEffect(() => {
    if (!data || source !== 'live') return;

    const marker = data.server_max_created_at;
    if (marker == null) return;

    // First live payload — remember the marker without firing.
    if (!primed.current) {
      lastSeen.current = marker;
      primed.current = true;
      return;
    }

    if (lastSeen.current === null || marker > lastSeen.current) {
      const newActive = data.active.filter(
        (o) => !lastSeen.current || o.created_at > lastSeen.current,
      );
      lastSeen.current = marker;
      if (newActive.length > 0) {
        const label =
          newActive.length === 1
            ? `New order · ${newActive[0].order_ref}`
            : `${newActive.length} new orders`;
        toast.show(label, 'info');
        if (hapticsEnabledRef.current) haptics.success();
        if (chimeEnabledRef.current) void playChime('Tafel', label);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Reset when we switch source (e.g. fixture → live), so the first live
  // payload after switching primes without firing.
  useEffect(() => {
    if (source !== 'live') {
      primed.current = false;
      lastSeen.current = null;
    }
  }, [source]);
}
