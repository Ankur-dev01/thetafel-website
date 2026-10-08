'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

type Enrolment = { factorId: string; qr: string; secret: string }

const inputCls =
  'mt-2 w-full rounded-lg border border-[#e4dbc8] px-3 py-2 text-[18px] tracking-[0.3em] text-center outline-none focus:border-[#d4820a]'
const buttonCls =
  'mt-4 w-full rounded-full bg-[#d4820a] px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#1e1508] disabled:opacity-40'

export default function MfaClient({ factorId }: { factorId: string | null }) {
  const router = useRouter()
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const supabase = createSupabaseBrowserClient()

  async function startEnrolment() {
    setBusy(true)
    setError(null)
    try {
      // A half-finished earlier attempt leaves an unverified factor behind; remove it first.
      const { data: existing } = await supabase.auth.mfa.listFactors()
      for (const f of existing?.all ?? []) {
        if (f.factor_type === 'totp' && f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
      }
      const { data, error: enrolErr } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'The Tafel admin' })
      if (enrolErr || !data) throw new Error(enrolErr?.message ?? 'Could not start enrolment')
      setEnrolment({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start enrolment')
    } finally {
      setBusy(false)
    }
  }

  async function verify(id: string) {
    setBusy(true)
    setError(null)
    try {
      const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: code.replace(/\s+/g, '') })
      if (verifyErr) throw new Error(verifyErr.message)
      router.replace('/admin')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed')
      setBusy(false)
    }
  }

  const activeFactor = enrolment?.factorId ?? factorId

  return (
    <div className="mt-5">
      {!activeFactor && (
        <>
          <p className="text-[13px] text-[#1e1508]">
            Admin access needs an authenticator app (Google Authenticator, Authy, 1Password). Set one up now: you will scan a QR code once.
          </p>
          <button type="button" className={buttonCls} onClick={startEnrolment} disabled={busy} data-testid="mfa-start">
            {busy ? 'Starting…' : 'Set up authenticator'}
          </button>
        </>
      )}

      {enrolment && (
        <div className="mt-2">
          <p className="text-[13px]">1. Scan this QR code with your authenticator app.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enrolment.qr} alt="Authenticator QR code" className="mx-auto mt-3 h-44 w-44" data-testid="mfa-qr" />
          <p className="mt-3 text-[12px] text-[#8c8577]">Cannot scan? Enter this key manually:</p>
          <code className="mt-1 block break-all rounded bg-[#faf6ee] px-2 py-1 text-[12px]" data-testid="mfa-secret">
            {enrolment.secret}
          </code>
          <p className="mt-4 text-[13px]">2. Enter the 6-digit code it shows.</p>
        </div>
      )}

      {activeFactor && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void verify(activeFactor)
          }}
        >
          {!enrolment && <p className="text-[13px]">Enter the 6-digit code from your authenticator app.</p>}
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^0-9 ]/g, '').slice(0, 7))}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            placeholder="000000"
            className={inputCls}
            data-testid="mfa-code"
          />
          <button type="submit" className={buttonCls} disabled={busy || code.replace(/\s+/g, '').length !== 6} data-testid="mfa-verify">
            {busy ? 'Checking…' : 'Verify'}
          </button>
        </form>
      )}

      {error && (
        <p className="mt-3 text-[12px] text-[#b3261e]" data-testid="mfa-error">
          {error}
        </p>
      )}
    </div>
  )
}
