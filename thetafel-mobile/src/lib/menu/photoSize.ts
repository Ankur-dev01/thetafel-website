// Pure sizing rules for menu photos before upload (APP-12). Kept free of
// native imports so they run under `node --test`.

/** Longest edge after resizing. The server stores a 1200 px rendition. */
export const PHOTO_LONG_EDGE_PX = 1600;
/** JPEG quality for the upload (0–1). 1600 px at 0.8 is typically 200–600 KB. */
export const PHOTO_JPEG_QUALITY = 0.8;

/**
 * The resize to apply, or null when the photo already fits. Only one side is
 * given so the manipulator keeps the aspect ratio; never upscales.
 */
export function resizeFor(
  width: number,
  height: number,
  longEdge: number = PHOTO_LONG_EDGE_PX,
): { width: number } | { height: number } | null {
  if (!(width > 0) || !(height > 0)) return null;
  if (Math.max(width, height) <= longEdge) return null;
  return width >= height ? { width: longEdge } : { height: longEdge };
}
