// The repeating new-order alert (APP-11), as pure logic with injected timers
// so it can be unit-tested with `node --test` (no React Native imports here).
//
// Rules:
//   - A new order rings at once, then every 15 s while it is unacknowledged.
//   - Several unacknowledged orders share ONE loop: never overlapping sounds.
//   - An order is acknowledged when someone opens it, or when its status moves
//     on from the status it had when it arrived (e.g. pending → confirmed, or
//     confirmed → preparing for auto-accepted orders), or when it leaves the
//     active list (cancelled, completed…).
//   - The loop gives up 5 minutes after the most recent new order.

export type AlertOrder = { id: string; status: string };

type TimerHandle = unknown;

export type AlertLoopDeps = {
  /** Play the chime once (plus haptic). Must not throw. */
  ring: () => void;
  now?: () => number;
  setInterval?: (fn: () => void, ms: number) => TimerHandle;
  clearInterval?: (handle: TimerHandle) => void;
  intervalMs?: number;
  maxMs?: number;
};

export const ALERT_INTERVAL_MS = 15_000;
export const ALERT_MAX_MS = 5 * 60_000;
/** A new order arriving within this long after a ring doesn't ring again. */
const RING_DEBOUNCE_MS = 3_000;

export class OrderAlertLoop {
  /** order id → status when it arrived (null: known from a push, not yet seen in a poll). */
  private pending = new Map<string, string | null>();
  private timer: TimerHandle | null = null;
  private windowStart = 0;
  private lastRing = Number.NEGATIVE_INFINITY;
  private readonly deps: Required<AlertLoopDeps>;

  constructor(deps: AlertLoopDeps) {
    this.deps = {
      now: () => Date.now(),
      setInterval: (fn, ms) => setInterval(fn, ms),
      clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>),
      intervalMs: ALERT_INTERVAL_MS,
      maxMs: ALERT_MAX_MS,
      ...deps,
    };
  }

  get isRinging(): boolean {
    return this.timer !== null;
  }

  get pendingIds(): string[] {
    return [...this.pending.keys()];
  }

  /** A new order (from a poll, with its status, or from a push, status null). */
  add(id: string, status: string | null): void {
    if (this.pending.has(id)) {
      if (this.pending.get(id) == null && status != null) this.pending.set(id, status);
      return;
    }
    this.pending.set(id, status);
    this.windowStart = this.deps.now();
    if (this.deps.now() - this.lastRing >= RING_DEBOUNCE_MS) {
      this.ringNow();
      this.restartTimer();
    } else if (!this.timer) {
      this.restartTimer();
    }
  }

  /** Compare against the latest active orders; drop the ones that moved on. */
  reconcile(active: readonly AlertOrder[]): void {
    if (this.pending.size === 0) return;
    const byId = new Map(active.map((o) => [o.id, o.status]));
    for (const [id, arrival] of [...this.pending]) {
      const current = byId.get(id);
      if (current === undefined) {
        // Not in the active list. A push can arrive before the poll sees the
        // order; keep those until they show up (or the 5 min cap).
        if (arrival != null) this.pending.delete(id);
      } else if (arrival == null) {
        this.pending.set(id, current);
      } else if (current !== arrival) {
        this.pending.delete(id);
      }
    }
    if (this.pending.size === 0) this.stopTimer();
  }

  /** Someone opened the order. */
  acknowledge(id: string): void {
    if (!this.pending.delete(id)) return;
    if (this.pending.size === 0) this.stopTimer();
  }

  /** Stop and forget everything (sign-out, chime turned off). */
  clear(): void {
    this.pending.clear();
    this.stopTimer();
  }

  private ringNow(): void {
    this.lastRing = this.deps.now();
    try {
      this.deps.ring();
    } catch {
      // a failed chime must never break order handling
    }
  }

  private tick = (): void => {
    if (this.pending.size === 0 || this.deps.now() - this.windowStart >= this.deps.maxMs) {
      this.clear();
      return;
    }
    this.ringNow();
  };

  private restartTimer(): void {
    this.stopTimer();
    this.timer = this.deps.setInterval(this.tick, this.deps.intervalMs);
  }

  private stopTimer(): void {
    if (this.timer !== null) this.deps.clearInterval(this.timer);
    this.timer = null;
  }
}
