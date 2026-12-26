// In-app "something changed" signal (APP-9).
//
// Screens keep their own data hooks, so before APP-9 advancing an order or
// closing a tab only refreshed the screen that did it; Today kept showing the
// old counts until its next 60 s poll. A successful mutation now calls
// notifyDataChanged(kind); hooks that show that data subscribe and do a
// silent refresh.

export type DataKind = 'orders' | 'tabs' | 'bookings' | 'guests';

type Listener = (kind: DataKind) => void;

const listeners = new Set<Listener>();

export function notifyDataChanged(kind: DataKind): void {
  for (const listener of [...listeners]) {
    try {
      listener(kind);
    } catch {
      // A listener's failure must never break the mutation that notified.
    }
  }
}

/** Subscribe; returns the unsubscribe function (use it as an effect cleanup). */
export function onDataChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
