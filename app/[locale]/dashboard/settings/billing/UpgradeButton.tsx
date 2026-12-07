'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from '@/i18n/routing'
import { buttonClasses } from '@/components/dashboard/kit/Button'
import Icon from '@/components/dashboard/kit/Icon'
import { useBodyScrollLock } from '@/lib/dashboard/useBodyScrollLock'

export type UpgradeLabels = {
  button: string
  title: string
  body: string
  confirm: string
  working: string
  keep: string
  errors: Record<string, string>
  errorGeneric: string
  switched: string
}

/**
 * "Upgrade to Plus/Premium". Confirms first, then POSTs the upgrade. A running
 * subscription switches in place (page refreshes); otherwise we go to Mollie
 * to pay the first month and come back to this page.
 */
export default function UpgradeButton({
  tier,
  locale,
  labels,
  variant = 'accent',
}: {
  tier: 'plus' | 'premium'
  locale: 'nl' | 'en'
  labels: UpgradeLabels
  variant?: 'accent' | 'primary' | 'light'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  useBodyScrollLock(open)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, busy])

  async function go() {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/dashboard/billing/upgrade?locale=${locale}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      })
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; code?: string; checkoutUrl?: string; switched?: boolean }
      if (res.ok && json.checkoutUrl) {
        window.location.assign(json.checkoutUrl)
        return
      }
      if (res.ok && json.switched) {
        setDone(true)
        setBusy(false)
        router.refresh()
        return
      }
      setError((json.code && labels.errors[json.code]) || labels.errorGeneric)
      setBusy(false)
    } catch {
      setError(labels.errorGeneric)
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null)
          setDone(false)
          setOpen(true)
        }}
        className={buttonClasses({ variant, size: 'md', full: true })}
        data-testid={`billing-upgrade-${tier}`}
      >
        {labels.button}
        <Icon name="arrow" size={18} />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/55 px-4 pb-4 backdrop-blur-[2px] sm:items-center sm:pb-0"
            onClick={() => !busy && setOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby={`upgrade-${tier}-title`}
              onClick={(e) => e.stopPropagation()}
              className="tf-dash w-full max-w-[440px] rounded-block bg-sheet p-6"
              data-testid="billing-upgrade-dialog"
            >
              <h3 id={`upgrade-${tier}-title`} className="tf-display text-[32px] text-ink">
                {done ? labels.switched : labels.title}
              </h3>
              {!done && <p className="mt-3 text-[15px] leading-relaxed text-ink">{labels.body}</p>}
              {error && (
                <p role="alert" className="mt-3 rounded-row bg-danger-bg px-4 py-3 text-[14px] text-danger" data-testid="billing-upgrade-error">
                  {error}
                </p>
              )}
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                {done ? (
                  <button type="button" onClick={() => setOpen(false)} className={buttonClasses({ variant: 'primary' })}>
                    OK
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      disabled={busy}
                      className={buttonClasses({ variant: 'outline' })}
                    >
                      {labels.keep}
                    </button>
                    <button
                      type="button"
                      onClick={go}
                      disabled={busy}
                      className={buttonClasses({ variant: 'accent' })}
                      data-testid="billing-upgrade-confirm"
                    >
                      {busy ? labels.working : labels.confirm}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
