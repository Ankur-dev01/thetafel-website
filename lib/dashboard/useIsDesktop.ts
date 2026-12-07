'use client';

import { useEffect, useState } from 'react';

/**
 * True at ≥ 768px (the dashboard's `md` breakpoint), false on phones and
 * during SSR / the first client pass. Overlays use it because a portal
 * escapes the `hidden md:block` wrapper that used to hide them.
 */
export function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 768px)');
    setIsDesktop(mql.matches);
    const onChange = () => setIsDesktop(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
}
