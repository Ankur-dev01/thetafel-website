'use client'

import { useState } from 'react'

export type ConfirmDialogProps = {
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  /** The admin must type exactly this text to enable the confirm button. */
  typedConfirm?: { expected: string; label: string }
  /** A required free-text box (e.g. the rejection reason). */
  textarea?: { label: string; max: number }
  /** Resolve with an error message to keep the dialog open, or null when done. */
  onConfirm: (values: { typed: string; text: string }) => Promise<string | null>
  onClose: () => void
}

export default function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, description, confirmLabel, danger, typedConfirm, textarea, onConfirm, onClose } = props
  const [typed, setTyped] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const typedOk = !typedConfirm || typed.trim() === typedConfirm.expected
  const textOk = !textarea || (text.trim().length > 0 && text.trim().length <= textarea.max)
  const canSubmit = typedOk && textOk && !busy

  async function submit() {
    if (!canSubmit) return
    setBusy(true)
    setError(null)
    const failure = await onConfirm({ typed: typed.trim(), text: text.trim() })
    if (failure) {
      setError(failure)
      setBusy(false)
    }
    // on success the caller closes the dialog
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" role="presentation" data-testid="confirm-overlay">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-[460px] rounded-2xl bg-white p-6 shadow-xl"
        data-testid="confirm-dialog"
      >
        <h2 id="confirm-title" className="text-[18px] font-semibold text-[#1e1508]">
          {title}
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-[#5f5846]">{description}</p>

        {textarea && (
          <label className="mt-4 block text-[12px] text-[#8c8577]">
            {textarea.label}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              maxLength={textarea.max + 50}
              className="mt-1 w-full rounded-lg border border-[#e4dbc8] px-3 py-2 text-[13px] text-[#1e1508] outline-none focus:border-[#d4820a]"
              data-testid="confirm-reason"
            />
            <span className={`block text-right text-[11px] ${text.trim().length > textarea.max ? 'text-[#b3261e]' : ''}`}>
              {text.trim().length}/{textarea.max}
            </span>
          </label>
        )}

        {typedConfirm && (
          <label className="mt-4 block text-[12px] text-[#8c8577]">
            {typedConfirm.label}
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="mt-1 w-full rounded-lg border border-[#e4dbc8] px-3 py-2 text-[14px] text-[#1e1508] outline-none focus:border-[#d4820a]"
              data-testid="confirm-input"
            />
          </label>
        )}

        {error && (
          <p className="mt-3 text-[12px] text-[#b3261e]" data-testid="confirm-error">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-full border border-[#e4dbc8] px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#5f5846]"
            data-testid="confirm-cancel"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className={`rounded-full px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.08em] disabled:opacity-40 ${
              danger ? 'bg-[#b3261e] text-white' : 'bg-[#d4820a] text-[#1e1508]'
            }`}
            data-testid="confirm-submit"
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
