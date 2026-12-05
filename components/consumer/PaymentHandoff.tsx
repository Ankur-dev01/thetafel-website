'use client'

// components/consumer/PaymentHandoff.tsx
//
// The tab side of the payment handoff (lib/embed/paymentHandoff.ts): tells the
// frame that opened it that it's ready, receives the checkout URL (and the
// booking-deposit draft), stores the draft, confirms, then goes to Mollie.

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { DEPOSIT_STASH_PREFIX } from '@/lib/booking/depositStash'
import {
  HANDOFF_ACK,
  HANDOFF_DELIVER,
  HANDOFF_READY,
  isAllowedHandoffTarget,
} from '@/lib/embed/paymentHandoff'

const GIVE_UP_MS = 30_000
const MAX_STASH_CHARS = 50_000

export function PaymentHandoff() {
  const t = useTranslations('embed.handoff')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const opener = window.opener as Window | null
    if (!opener) {
      // Opened directly (bookmark, reload after leaving): nothing to hand over.
      const id = window.setTimeout(() => setFailed(true), 0)
      return () => window.clearTimeout(id)
    }
    let delivered = false

    const onMessage = (event: MessageEvent) => {
      if (event.source !== opener || event.origin !== window.location.origin) return
      const data = event.data as { type?: unknown; next?: unknown; stash?: unknown } | null
      if (!data || typeof data !== 'object' || data.type !== HANDOFF_DELIVER) return
      if (delivered) return
      if (typeof data.next !== 'string' || !isAllowedHandoffTarget(data.next, window.location.origin)) {
        setFailed(true)
        return
      }
      const stash = data.stash as { key?: unknown; value?: unknown } | undefined
      if (stash) {
        if (
          typeof stash.key !== 'string' ||
          !stash.key.startsWith(DEPOSIT_STASH_PREFIX) ||
          typeof stash.value !== 'string' ||
          stash.value.length > MAX_STASH_CHARS
        ) {
          setFailed(true)
          return
        }
        try {
          sessionStorage.setItem(stash.key, stash.value)
        } catch {
          // Storage blocked: the return page shows its "lost draft" state and
          // the orphan-deposit cron refunds the payment. Still go on to pay.
        }
      }
      delivered = true
      try {
        opener.postMessage({ type: HANDOFF_ACK }, window.location.origin)
      } catch {
        // ignore
      }
      window.location.replace(data.next)
    }

    window.addEventListener('message', onMessage)
    const announce = () => {
      if (delivered) return
      try {
        opener.postMessage({ type: HANDOFF_READY }, window.location.origin)
      } catch {
        // ignore
      }
    }
    announce()
    const ping = window.setInterval(announce, 300)
    const giveUp = window.setTimeout(() => {
      if (!delivered) setFailed(true)
    }, GIVE_UP_MS)

    return () => {
      window.removeEventListener('message', onMessage)
      window.clearInterval(ping)
      window.clearTimeout(giveUp)
    }
  }, [])

  return (
    <div
      style={{
        flex: '1 1 auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 24px',
      }}
    >
      <div style={{ maxWidth: 420, textAlign: 'center' }}>
        <h1
          style={{
            fontFamily: 'var(--font-raleway), Raleway, sans-serif',
            fontWeight: 900,
            fontSize: 26,
            lineHeight: 1.2,
            color: '#0f0d08',
            margin: 0,
          }}
        >
          {failed ? t('failedTitle') : t('title')}
        </h1>
        <p
          role="status"
          style={{
            fontFamily: 'var(--font-jost), Jost, sans-serif',
            fontWeight: 400,
            fontSize: 15,
            lineHeight: 1.5,
            color: 'rgba(15, 13, 8, 0.7)',
            marginTop: 12,
          }}
        >
          {failed ? t('failedBody') : t('body')}
        </p>
      </div>
    </div>
  )
}
