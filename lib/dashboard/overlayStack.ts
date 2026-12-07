'use client';

// lib/dashboard/overlayStack.ts
//
// Which dashboard overlay is on top. Dialogs open on top of panels (e.g.
// the item edit dialog over the item detail panel, a delete confirmation
// over the edit dialog); Escape must close only the top one, not all of them
// at once. Every overlay registers while open; `isTop()` answers for it.

import { useCallback, useEffect, useRef } from 'react';

const stack: object[] = [];

export function useOverlayStack(open: boolean): () => boolean {
  const token = useRef<object>({});
  useEffect(() => {
    if (!open) return;
    const t = token.current;
    stack.push(t);
    return () => {
      const i = stack.lastIndexOf(t);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [open]);
  return useCallback(() => stack[stack.length - 1] === token.current, []);
}
