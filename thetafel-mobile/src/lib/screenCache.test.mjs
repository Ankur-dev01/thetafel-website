import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import {
  clearScreens,
  dropScreen,
  readScreen,
  screenGeneration,
  screenKeys,
  writeScreen,
} from './screenCache.ts';

beforeEach(() => clearScreens());

test('gives back the last payload per key', () => {
  assert.equal(readScreen('today'), null);
  writeScreen('today', { a: 1 });
  writeScreen('today', { a: 2 });
  assert.deepEqual(readScreen('today').data, { a: 2 });
  assert.ok(readScreen('today').fetchedAt instanceof Date);
  assert.equal(readScreen(screenKeys.bookingsDay('2026-12-31')), null);
  assert.equal(readScreen(null), null);
  dropScreen('today');
  assert.equal(readScreen('today'), null);
});

test('signing out empties it, also for a request still running', () => {
  const startedIn = screenGeneration();
  writeScreen('orders', ['old account']);
  clearScreens();
  writeScreen('orders', ['old account'], startedIn);
  assert.equal(readScreen('orders'), null);
  writeScreen('orders', ['new account'], screenGeneration());
  assert.deepEqual(readScreen('orders').data, ['new account']);
});

test('drops the oldest entry when full, not one that was just refreshed', () => {
  writeScreen('first', 1);
  writeScreen('second', 2);
  for (let i = 0; i < 78; i++) writeScreen(`x${i}`, i);
  writeScreen('first', 1);
  writeScreen('extra', 3);
  assert.equal(readScreen('second'), null);
  assert.equal(readScreen('first').data, 1);
});
