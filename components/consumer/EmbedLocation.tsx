'use client'

// components/consumer/EmbedLocation.tsx
//
// Tells the Tafel website widget (public/widget.js) which step of the journey
// its panel is showing, so the widget can offer "back to the choice" and start
// over after a finished booking or order. Only the step name is sent: no path,
// no personal data. Does nothing outside a frame.

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { postToHost } from '@/lib/embed/client'

const STEP: Array<[RegExp, 'choose' | 'book' | 'takeaway' | 'done']> = [
  [/^(?:\/en)?\/r\/[^/]+\/widget\/?$/, 'choose'],
  [/^(?:\/en)?\/r\/[^/]+\/(?:book\/confirmed|order\/confirmed\/[^/]+)\/?$/, 'done'],
  [/^(?:\/en)?\/r\/[^/]+\/book(?:\/.*)?$/, 'book'],
  [/^(?:\/en)?\/r\/[^/]+\/order(?:\/.*)?$/, 'takeaway'],
]

export function EmbedLocation() {
  const pathname = usePathname()
  useEffect(() => {
    if (!pathname) return
    const hit = STEP.find(([re]) => re.test(pathname))
    if (hit) postToHost({ type: 'tafel:step', step: hit[1] })
  }, [pathname])
  return null
}
