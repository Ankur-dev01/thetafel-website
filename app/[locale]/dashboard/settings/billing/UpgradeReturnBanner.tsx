'use client'

import { useEffect } from 'react'
import { useRouter } from '@/i18n/routing'

/**
 * Shown after Mollie sends the owner back from an upgrade payment
 * (?upgrade=<payment id>). While the payment is still pending (the webhook has
 * not landed yet) the page re-checks every few seconds, for up to a minute.
 */
export default function UpgradeReturnBanner({
  state,
  text,
}: {
  state: 'paid' | 'pending' | 'failed'
  text: string
}) {
  const router = useRouter()

  useEffect(() => {
    if (state !== 'pending') return
    let tries = 0
    const id = setInterval(() => {
      tries += 1
      if (tries > 20) {
        clearInterval(id)
        return
      }
      router.refresh()
    }, 3000)
    return () => clearInterval(id)
  }, [state, router])

  const tone =
    state === 'paid' ? 'bg-sage text-sage-ink' : state === 'failed' ? 'bg-danger-bg text-danger' : 'bg-ochre text-ink'

  return (
    <p role="status" className={`mt-5 rounded-row px-5 py-4 text-[15px] font-medium ${tone}`} data-testid={`billing-upgrade-return-${state}`}>
      {text}
    </p>
  )
}
