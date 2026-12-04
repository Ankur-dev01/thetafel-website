// Maps a failed direct PUT to Supabase Storage (APP-12) onto our own error
// codes. Storage sometimes answers with the real HTTP status and sometimes
// with 400 and the real status inside the JSON body ("statusCode": "413").
// Pure, so it is unit-tested.

export type StorageUploadErrorCode = 'too_large' | 'bad_mime' | 'upload_failed';

export function storageUploadErrorCode(status: number, body: unknown): StorageUploadErrorCode {
  const b = (body && typeof body === 'object' ? body : {}) as {
    statusCode?: unknown;
    error?: unknown;
    message?: unknown;
  };
  const inner = Number(b.statusCode);
  const text = `${typeof b.error === 'string' ? b.error : ''} ${typeof b.message === 'string' ? b.message : ''}`.toLowerCase();
  const effective = Number.isFinite(inner) && inner > 0 ? inner : status;

  if (effective === 413 || text.includes('too large') || text.includes('payload')) return 'too_large';
  if (effective === 415 || text.includes('mime')) return 'bad_mime';
  // Anything else, including an expired or already-used signed URL
  // (400/403 "invalid signature"), is a plain "upload failed, try again":
  // retrying asks for a fresh URL.
  return 'upload_failed';
}
