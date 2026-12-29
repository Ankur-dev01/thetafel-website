// Nothing personal may reach Sentry from the app.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { isExpectedError, scrubEvent, scrubString } from './scrub.ts';

test('emails, phone numbers, URL queries and link tokens are removed from text', () => {
  assert.equal(scrubString('mail jan.de-vries+x@example.nl now'), 'mail [email] now');
  assert.equal(scrubString('call +31 6 12345678 please'), 'call [phone] please');
  assert.equal(
    scrubString('GET https://www.thetafel.nl/api/guests?q=jan%40example.nl'),
    'GET https://www.thetafel.nl/api/guests',
  );
  assert.equal(scrubString('/orders/zTpNxM3Yb_LoVn9hh6D7FZjrC1/status'), '/orders/[token]/status');
});

test('ids, dates and the app release are kept', () => {
  for (const s of [
    'nl.thetafel.mobile@1.0.0+13',
    '9b725c54b4d583fa123456789a0346ce5c57a25a',
    'order 47da4173-9b14-4079-a9b5-4efaf0096b40',
    '2026-12-29 at 19:00, party of 4',
  ]) {
    assert.equal(scrubString(s), s);
  }
});

test('an error event loses the user and every sensitive value', () => {
  const out = scrubEvent({
    event_id: 'abc',
    user: { id: 'device-1', ip_address: '1.2.3.4' },
    exception: { values: [{ type: 'Error', value: 'no guest jan@example.nl' }] },
    extra: { guest_name: 'Jan', nested: { access_token: 'x', status: 500 } },
  });
  assert.equal('user' in out, false);
  assert.equal(out.exception.values[0].value, 'no guest [email]');
  assert.deepEqual(out.extra, { guest_name: '[Filtered]', nested: { access_token: '[Filtered]', status: 500 } });
});

test('a performance trace is scrubbed too, spans included', () => {
  const out = scrubEvent({
    type: 'transaction',
    transaction: 'orders/[id]',
    spans: [
      {
        span_id: '1234567890abcdef',
        description: 'GET https://x.supabase.co/rest/v1/guests?email=eq.jan%40example.nl',
        data: { 'http.query': '?email=eq.jan%40example.nl', url: 'https://x.co/a?phone=0612345678', 'http.response.status_code': 200 },
      },
    ],
  });
  assert.doesNotMatch(JSON.stringify(out), /jan%40|0612345678/);
  assert.equal(out.transaction, 'orders/[id]');
  assert.equal(out.spans[0].span_id, '1234567890abcdef');
  assert.equal(out.spans[0].data['http.response.status_code'], 200);
});

test('SDK internals and bundle ids pass through by reference', () => {
  const sdkProcessingMetadata = {};
  sdkProcessingMetadata.self = sdkProcessingMetadata;
  const debug_meta = { images: [{ debug_id: '12345678-1234-4123-8123-123456789012' }] };
  const out = scrubEvent({ sdkProcessingMetadata, debug_meta });
  assert.equal(out.sdkProcessingMetadata, sdkProcessingMetadata);
  assert.equal(out.debug_meta, debug_meta);
});

test('everyday connection problems are not reported, real bugs are', () => {
  assert.equal(isExpectedError({ name: 'TafelApiError', kind: 'NETWORK' }), true);
  assert.equal(isExpectedError({ name: 'AuthRetryableFetchError' }), true);
  assert.equal(isExpectedError({ name: 'TafelApiError', kind: 'PARSE' }), false);
  assert.equal(isExpectedError(new TypeError('x is undefined')), false);
  assert.equal(isExpectedError(undefined), false);
});
