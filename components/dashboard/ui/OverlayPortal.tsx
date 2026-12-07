'use client';

import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

/**
 * OverlayPortal — renders dashboard overlays (dialogs, side panels, sheets)
 * at the top of the dashboard shell instead of inside the page.
 *
 * Why: pages sit inside animated / hover-lifted wrappers (.tf-page-in,
 * .tf-stagger, .tf-lift). Any element with a transform, or a running
 * transform animation, becomes the containing block for `position: fixed`
 * children, so a "full-screen" dialog rendered inside it was clipped to the
 * cream sheet and scrolled with the page (Dec 2026 bug: menu item popup,
 * edit dialog and photo dialog drawn half off-screen).
 *
 * The portal target is the outermost `.tf-dash` element (the shell root,
 * which carries the dashboard font variables and is never transformed), so
 * overlays keep the dashboard fonts and styles. Falls back to <body>.
 * Renders nothing during SSR and the first client pass.
 */
export default function OverlayPortal({ children }: { children: React.ReactNode }) {
  // false on the server and during hydration, true afterwards.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!mounted) return null;
  const target = (document.querySelector('.tf-dash') as HTMLElement | null) ?? document.body;
  return createPortal(children, target);
}

function noopSubscribe() {
  return () => {};
}
