'use client'

import { useState, type FormEvent } from 'react'
import { confirmationMatches, type DeletionBlocker } from '@/lib/account/deletion'

type ErrorCode = 'name_mismatch' | 'wrong_password' | 'rate_limited' | 'forbidden' | 'incomplete' | 'generic'

type Labels = {
  warning: string
  confirmLabel: string
  passwordLabel: string
  submit: string
  submitting: string
  blockedTitle: string
  blocked: Record<DeletionBlocker, string>
  errors: Record<ErrorCode, string>
}

const font = { fontFamily: 'var(--font-jost), Jost, sans-serif' } as const
const inputClass =
  'mt-1.5 w-full rounded-row border border-hairline bg-paper px-3 py-2.5 text-[15px] text-ink outline-none focus:border-danger'

// LAUNCH-4 U2: the owner retypes the restaurant name and their password. The server re-checks
// everything (owner-only, name, password, blocking conditions); this form only gives fast feedback.
export default function DeleteAccountForm({
  locale,
  restaurantName,
  labels,
}: {
  locale: 'nl' | 'en'
  restaurantName: string
  labels: Labels
}) {
  const [confirmName, setConfirmName] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [blockers, setBlockers] = useState<DeletionBlocker[]>([])

  const ready = confirmationMatches(confirmName, restaurantName) && password.length > 0 && !pending

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setPending(true)
    setError(null)
    setBlockers([])
    try {
      const res = await fetch('/api/dashboard/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmName, password }),
      })
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; code?: string; blockers?: DeletionBlocker[] }
      if (res.ok && json.ok) {
        // The session is gone: a full page load to the public confirmation page.
        window.location.href = locale === 'en' ? '/en/account-deleted' : '/account-deleted'
        return
      }
      if (json.code === 'blocked' && Array.isArray(json.blockers)) {
        setBlockers(json.blockers)
      } else {
        const code = (json.code ?? 'generic') as ErrorCode
        setError(labels.errors[code] ?? labels.errors.generic)
      }
    } catch {
      setError(labels.errors.generic)
    }
    setPending(false)
  }

  return (
    <form onSubmit={onSubmit} className="mt-6" data-testid="account-delete-form">
      <p
        className="rounded-row bg-danger-bg p-4 text-[14px] leading-relaxed text-danger"
        style={{ ...font, fontWeight: 400 }}
        data-testid="account-delete-warning"
      >
        {labels.warning}
      </p>

      <label className="mt-6 block text-[13px] text-ink" style={{ ...font, fontWeight: 600 }}>
        {labels.confirmLabel}
        <input
          className={inputClass}
          style={{ ...font, fontWeight: 400 }}
          value={confirmName}
          onChange={(e) => setConfirmName(e.target.value)}
          autoComplete="off"
          name="confirmName"
          data-testid="account-delete-confirm-name"
        />
      </label>

      <label className="mt-4 block text-[13px] text-ink" style={{ ...font, fontWeight: 600 }}>
        {labels.passwordLabel}
        <input
          className={inputClass}
          style={{ ...font, fontWeight: 400 }}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          name="password"
          data-testid="account-delete-password"
        />
      </label>

      {blockers.length > 0 && (
        <div role="alert" className="mt-5 rounded-row bg-ochre/40 p-4" data-testid="account-delete-blocked">
          <p className="text-[14px] text-ink" style={{ ...font, fontWeight: 600 }}>
            {labels.blockedTitle}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px] text-ink" style={{ ...font, fontWeight: 400 }}>
            {blockers.map((b) => (
              <li key={b} data-testid={`account-delete-blocker-${b}`}>
                {labels.blocked[b]}
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-5 text-[14px] text-danger" style={{ ...font, fontWeight: 400 }} data-testid="account-delete-error">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={!ready}
        className="tafel-tap mt-6 rounded-full bg-danger px-5 py-3 text-[14px] text-sheet disabled:opacity-40"
        style={{ ...font, fontWeight: 600 }}
        data-testid="account-delete-submit"
      >
        {pending ? labels.submitting : labels.submit}
      </button>
    </form>
  )
}
