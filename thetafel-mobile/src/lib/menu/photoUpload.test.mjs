// APP-12: menu photo upload — client-side sizing and Storage error mapping.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { resizeFor, PHOTO_LONG_EDGE_PX } from './photoSize.ts';
import { storageUploadErrorCode } from './storageUploadError.ts';

test('resizes the long edge of a 12 MP camera photo to 1600 px', () => {
  assert.deepEqual(resizeFor(4032, 3024), { width: PHOTO_LONG_EDGE_PX });
  assert.deepEqual(resizeFor(3024, 4032), { height: PHOTO_LONG_EDGE_PX });
});

test('never upscales, and ignores unknown sizes', () => {
  assert.equal(resizeFor(1600, 900), null);
  assert.equal(resizeFor(800, 600), null);
  assert.equal(resizeFor(0, 0), null);
  assert.equal(resizeFor(Number.NaN, 100), null);
});

test('Storage errors map to too_large / bad_mime / upload_failed', () => {
  assert.equal(storageUploadErrorCode(413, null), 'too_large');
  assert.equal(storageUploadErrorCode(400, { statusCode: '413', error: 'Payload too large' }), 'too_large');
  assert.equal(storageUploadErrorCode(400, { statusCode: '415', error: 'invalid_mime_type' }), 'bad_mime');
  assert.equal(storageUploadErrorCode(400, { error: 'InvalidRequest', message: 'mime type image/heic is not supported' }), 'bad_mime');
  assert.equal(storageUploadErrorCode(403, { error: 'Unauthorized', message: 'invalid signature' }), 'upload_failed');
  assert.equal(storageUploadErrorCode(500, null), 'upload_failed');
});
