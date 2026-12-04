// APP-11: repeating new-order chime.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { OrderAlertLoop, ALERT_INTERVAL_MS, ALERT_MAX_MS } from './alertLoop.ts';

function harness() {
  let now = 0;
  let timers = [];
  let rings = 0;
  const loop = new OrderAlertLoop({
    ring: () => {
      rings += 1;
    },
    now: () => now,
    setInterval: (fn, ms) => {
      const t = { fn, ms, next: now + ms };
      timers.push(t);
      return t;
    },
    clearInterval: (t) => {
      timers = timers.filter((x) => x !== t);
    },
  });
  const advance = (ms) => {
    const end = now + ms;
    for (;;) {
      const due = timers.filter((t) => t.next <= end).sort((a, b) => a.next - b.next)[0];
      if (!due) break;
      now = due.next;
      due.next += due.ms;
      due.fn();
    }
    now = end;
  };
  return { loop, advance, rings: () => rings, timers: () => timers.length };
}

test('rings at once, then every 15 s until acknowledged', () => {
  const h = harness();
  h.loop.add('a', 'pending');
  assert.equal(h.rings(), 1);
  h.advance(ALERT_INTERVAL_MS);
  assert.equal(h.rings(), 2);
  h.advance(ALERT_INTERVAL_MS * 2);
  assert.equal(h.rings(), 4);
  h.loop.acknowledge('a');
  h.advance(ALERT_INTERVAL_MS * 3);
  assert.equal(h.rings(), 4);
  assert.equal(h.loop.isRinging, false);
  assert.equal(h.timers(), 0);
});

test('several orders share one loop (no overlapping timers)', () => {
  const h = harness();
  h.loop.add('a', 'pending');
  h.loop.add('b', 'pending'); // same instant: debounced, no second ring
  assert.equal(h.rings(), 1);
  assert.equal(h.timers(), 1);
  h.advance(10_000);
  h.loop.add('c', 'confirmed'); // later order rings right away and restarts the cadence
  assert.equal(h.rings(), 2);
  assert.equal(h.timers(), 1);
  h.loop.acknowledge('a');
  h.loop.acknowledge('b');
  h.advance(ALERT_INTERVAL_MS);
  assert.equal(h.rings(), 3); // c still pending
  h.loop.acknowledge('c');
  assert.equal(h.loop.isRinging, false);
});

test('status moving on acknowledges; unchanged status keeps ringing', () => {
  const h = harness();
  h.loop.add('a', 'pending');
  h.loop.add('b', 'confirmed'); // auto-accepted order arrives as confirmed
  h.loop.reconcile([{ id: 'a', status: 'pending' }, { id: 'b', status: 'confirmed' }]);
  assert.deepEqual(h.loop.pendingIds.sort(), ['a', 'b']);
  h.loop.reconcile([{ id: 'a', status: 'confirmed' }, { id: 'b', status: 'confirmed' }]);
  assert.deepEqual(h.loop.pendingIds, ['b']);
  h.loop.reconcile([{ id: 'b', status: 'preparing' }]);
  assert.equal(h.loop.isRinging, false);
});

test('order leaving the active list acknowledges it', () => {
  const h = harness();
  h.loop.add('a', 'pending');
  h.loop.reconcile([]);
  assert.equal(h.loop.isRinging, false);
});

test('a push-only order waits for the poll, then follows its status', () => {
  const h = harness();
  h.loop.add('a', null);
  h.loop.reconcile([]); // poll has not seen it yet: keep ringing
  assert.equal(h.loop.isRinging, true);
  h.loop.reconcile([{ id: 'a', status: 'pending' }]);
  h.loop.add('a', 'pending'); // poll also reports it as new: no extra ring
  assert.equal(h.rings(), 1);
  h.loop.reconcile([{ id: 'a', status: 'preparing' }]);
  assert.equal(h.loop.isRinging, false);
});

test('gives up 5 minutes after the last new order', () => {
  const h = harness();
  h.loop.add('a', 'pending');
  h.advance(ALERT_MAX_MS + ALERT_INTERVAL_MS);
  assert.equal(h.loop.isRinging, false);
  assert.equal(h.loop.pendingIds.length, 0);
  // 1 immediate + one per 15 s inside the 5 min window
  assert.equal(h.rings(), 1 + ALERT_MAX_MS / ALERT_INTERVAL_MS - 1);
});
