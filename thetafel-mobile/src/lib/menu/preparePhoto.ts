// Shrinks a picked photo before it is uploaded (APP-12).
//
// Phone camera photos are often 3–10 MB and may be HEIC. Re-encoding every
// photo here to a JPEG of at most 1600 px (≈0.2–0.6 MB) means:
//   - the bucket's 5 MB limit is never the reason an upload fails,
//   - HEIC / HEIF (or anything else the OS can decode) arrives as JPEG,
//     which the server accepts,
//   - EXIF metadata such as GPS is dropped before the bytes leave the phone.
//
// expo-image-manipulator is a native module: adding it needs a new APK.

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { PHOTO_JPEG_QUALITY, resizeFor } from './photoSize';

export type PreparedPhoto = { uri: string; width: number; height: number; mime: 'image/jpeg' };

export class PhotoPrepareError extends Error {
  readonly code = 'corrupt';
  constructor(cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = 'PhotoPrepareError';
  }
}

export async function preparePhoto(uri: string): Promise<PreparedPhoto> {
  try {
    const original = await ImageManipulator.manipulate(uri).renderAsync();
    const resize = resizeFor(original.width, original.height);
    const image = resize
      ? await ImageManipulator.manipulate(original).resize({ width: null, height: null, ...resize }).renderAsync()
      : original;
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: PHOTO_JPEG_QUALITY });
    return { uri: saved.uri, width: saved.width, height: saved.height, mime: 'image/jpeg' };
  } catch (err) {
    // The OS could not decode it (corrupt file, unsupported format).
    throw new PhotoPrepareError(err);
  }
}
