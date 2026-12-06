'use client';

// lib/dashboard/useBodyScrollLock.ts
//
// Shared page-scroll lock for the dashboard's overlays (detail panel,
// detail sheet, "Meer" sheet).
//
// Each overlay used to save `document.body.style.overflow`, set 'hidden',
// and put the saved value back on close. With two overlays mounted at once
// (every list page mounts BOTH the desktop DetailPanel and the phone
// DetailSheet for the selected item) and their effects re-running on every
// re-render (a new onClose each render, every 30s poll), React's
// "all cleanups, then all setups" ordering let one overlay save the OTHER
// overlay's 'hidden' as its "previous" value. Closing everything then
// restored 'hidden': the page stopped scrolling while clicks still worked,
// until a reload. That's the stuck-scroll bug on the Orders page.
//
// Now every lock is counted. The page locks while at least one overlay
// holds a lock and is always fully unlocked when the last one lets go, in
// whatever order they mount, re-render or unmount.

import { useEffect } from 'react';

let activeLocks = 0;

function applyLock() {
  document.body.style.overflow = activeLocks > 0 ? 'hidden' : '';
}

export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    activeLocks += 1;
    applyLock();
    return () => {
      activeLocks = Math.max(0, activeLocks - 1);
      applyLock();
    };
  }, [locked]);
}
