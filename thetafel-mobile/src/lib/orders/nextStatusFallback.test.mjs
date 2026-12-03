// The app's fallback advance map must equal the server's (APP-9).
// Imports the website's lib/orders/nextStatus.ts straight from the repo root.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fallbackAwaitsTabClose, fallbackNextStatus } from './nextStatusFallback.ts';
import { awaitsTabClose, nextOrderStatus } from '../../../../lib/orders/nextStatus.ts';

const STATUSES = ['pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled', 'refunded'];
const TYPES = ['qr', 'takeaway'];

test('fallback map equals the server map for every status, order type and tab state', () => {
  for (const status of STATUSES) {
    for (const orderType of TYPES) {
      for (const onOpenTab of [false, true]) {
        const ctx = { orderType, onOpenTab };
        assert.equal(fallbackNextStatus(status, ctx), nextOrderStatus(status, ctx), `${status}/${orderType}/tab=${onOpenTab}`);
        assert.equal(fallbackAwaitsTabClose(status, ctx), awaitsTabClose(status, ctx), `${status}/${orderType}/tab=${onOpenTab}`);
      }
    }
  }
});

test('a served pay-at-table order on an open tab has no Complete step (the APP-9 device bug)', () => {
  assert.equal(fallbackNextStatus('served', { orderType: 'qr', onOpenTab: true }), null);
  assert.equal(fallbackAwaitsTabClose('served', { orderType: 'qr', onOpenTab: true }), true);
});
