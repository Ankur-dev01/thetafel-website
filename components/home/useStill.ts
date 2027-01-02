'use client'

import { useSyncExternalStore } from 'react'

const REDUCED = '(prefers-reduced-motion: reduce)'
const subscribe = (notify: () => void) => {
  const query = window.matchMedia(REDUCED)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

/** Whether the visitor has asked for no motion. The pinned scenes of the homepage are plain sections then. */
export const useStill = () => useSyncExternalStore(subscribe, () => window.matchMedia(REDUCED).matches, () => false)
