import assert from 'node:assert/strict';
import { test } from 'node:test';

import { appPathForHref, appTabForHref, canOpenAppTab, homeAppTab } from './appTabs.ts';

const kitchen = { tabs: ['orders', 'settings'] };
const service = { tabs: ['today', 'bookings', 'orders', 'tables', 'settings'] };

test('home tab: Today when allowed, else the first visible tab', () => {
  assert.equal(homeAppTab(service), 'today');
  assert.equal(homeAppTab(kitchen), 'orders');
  assert.equal(homeAppTab(null), 'today');
});

test('alert hrefs map to app tabs', () => {
  assert.equal(appTabForHref('/nl/dashboard/orders'), 'orders');
  assert.equal(appTabForHref('/dashboard/bookings?x=1'), 'bookings');
  assert.equal(appTabForHref('/en/dashboard/tabs/abc'), 'tables');
  assert.equal(appTabForHref('/nl/dashboard/floor'), 'tables');
  assert.equal(appTabForHref('/nl/dashboard/menu'), 'menu');
  assert.equal(appTabForHref('/nl/dashboard/settings/payments'), 'settings');
  assert.equal(appTabForHref('/nl/dashboard'), 'today');
  assert.equal(appTabForHref('/nlx/dashboard/orders'), 'today');
});

test('an alert about payments opens the payments page, not the settings list', () => {
  assert.equal(appPathForHref('/dashboard/settings/payments'), '/settings/payments');
  assert.equal(appPathForHref('/nl/dashboard/settings/notifications'), '/settings/notifications');
  assert.equal(appPathForHref('/dashboard/settings/team'), '/settings');
  assert.equal(appPathForHref('/dashboard/orders?filter=ready_stale'), '/orders');
});

test('service cannot open the menu tab (link must not render)', () => {
  assert.equal(canOpenAppTab(service, appTabForHref('/nl/dashboard/menu')), false);
});
