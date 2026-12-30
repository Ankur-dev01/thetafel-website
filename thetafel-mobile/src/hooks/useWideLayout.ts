import { useWindowDimensions } from 'react-native';

/** From this width on (large tablets, tablets in landscape) the app stops stretching. */
export const WIDE_BREAKPOINT = 840;
/** Widest a screen's content column gets on such a display. */
export const CONTENT_MAX_WIDTH = 760;
/** Widest a sign-in form, bottom sheet or similar single block gets. */
export const BLOCK_MAX_WIDTH = 560;

/**
 * Tablet layout. Phones and small tablets use the full width; on wider
 * windows the screens sit in one centred column on the ink shell, like the
 * cream sheet on the web dashboard. Follows rotation and split screen,
 * because Android 16 ignores the portrait lock on large displays.
 *
 * Returns the space to leave on each side of the column (0 on phones).
 */
export function useSideGutter(): number {
  const { width } = useWindowDimensions();
  return width >= WIDE_BREAKPOINT ? Math.round((width - CONTENT_MAX_WIDTH) / 2) : 0;
}
