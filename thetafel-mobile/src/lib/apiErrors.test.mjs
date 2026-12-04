// APP-12: one error → message mapping for the whole app.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { errorKey } from './apiErrors.ts';

test('"offline" only for a real offline error', () => {
  assert.equal(errorKey({ kind: 'NETWORK', status: 0, code: 'offline' }), 'errors.offline');
  assert.equal(errorKey({ kind: 'UNREACHABLE', status: 0, code: 'unreachable' }), 'errors.unreachable');
  assert.equal(errorKey({ kind: 'SERVER', status: 500, code: null }), 'errors.server');
});

test('photo codes and edge statuses get specific messages', () => {
  assert.equal(errorKey({ kind: 'UNKNOWN', status: 400, code: 'too_large' }), 'errors.photo_too_large');
  assert.equal(errorKey({ kind: 'UNKNOWN', status: 413, code: null }), 'errors.photo_too_large');
  assert.equal(errorKey({ kind: 'UNKNOWN', status: 400, code: 'mime_mismatch' }), 'errors.photo_bad_type');
  assert.equal(errorKey({ kind: 'UNKNOWN', status: 0, code: 'corrupt' }), 'errors.photo_corrupt');
});

test('auth and permission', () => {
  assert.equal(errorKey({ kind: 'UNAUTHENTICATED', status: 401, code: 'not_authenticated' }), 'errors.session_expired');
  assert.equal(errorKey({ kind: 'FORBIDDEN', status: 403, code: 'forbidden' }), 'errors.forbidden');
  assert.equal(errorKey({ kind: 'FORBIDDEN', status: 403, code: 'not_staff' }), 'errors.deactivated');
});

test('unknown 4xx falls back to the screen key', () => {
  assert.equal(errorKey({ kind: 'UNKNOWN', status: 400, code: 'something_new' }, 'menu_toasts.saveFailed'), 'menu_toasts.saveFailed');
  assert.equal(errorKey(null), 'errors.generic');
  assert.equal(errorKey(new Error('boom')), 'errors.generic');
});

test('every mapped key exists in both languages', async () => {
  const { readFileSync } = await import('node:fs');
  const nl = JSON.parse(readFileSync(new URL('../i18n/nl.json', import.meta.url), 'utf8'));
  const en = JSON.parse(readFileSync(new URL('../i18n/en.json', import.meta.url), 'utf8'));
  const src = readFileSync(new URL('./apiErrors.ts', import.meta.url), 'utf8');
  const keys = new Set([...src.matchAll(/'((?:errors)\.[a-z_]+)'/g)].map((m) => m[1]));
  for (const key of keys) {
    const [ns, k] = key.split('.');
    assert.ok(nl[ns]?.[k], `nl missing ${key}`);
    assert.ok(en[ns]?.[k], `en missing ${key}`);
  }
});

test('validation statuses read as "check your input"', () => {
  assert.equal(errorKey({ kind: 'UNKNOWN', status: 400, code: 'invalid_hours' }), 'errors.invalid');
  assert.equal(errorKey({ kind: 'UNKNOWN', status: 422, code: null }), 'errors.invalid');
  // a known code still wins
  assert.equal(errorKey({ kind: 'UNKNOWN', status: 400, code: 'too_small' }), 'errors.photo_too_small');
});
