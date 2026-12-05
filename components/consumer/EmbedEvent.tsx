'use client'

// components/consumer/EmbedEvent.tsx
//
// Tells the Tafel website widget (public/widget.js), when this page runs in
// its frame, that something happened, so the widget can pass it on to the
// restaurant's own analytics. Carries no personal data: only the event name.

import { useEffect } from 'react'
import { postToHost } from '@/lib/embed/client'

export function EmbedEvent({ name }: { name: 'booking_completed' }) {
  useEffect(() => {
    postToHost({ type: 'tafel:event', name })
  }, [name])
  return null
}
