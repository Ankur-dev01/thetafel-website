'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import ConfirmDialog, { type ConfirmDialogProps } from '../../ConfirmDialog'

type Props = {
  id: string
  slug: string
  status: string
  /** Set when the restaurant is soft-deleted: approving restores it, and the dialog says so. */
  deletedAt?: string | null
  /** "This restaurant was deleted on <date>. Restore it first." */
  deletedMessage?: string | null
  /** The owner was erased through a GDPR deletion: it can never be restored. */
  gdprErased?: boolean
  /** From the server: can this restaurant be approved right now, and if not, why. */
  readyForApproval: boolean
  notReadyReason: string | null
}

type Pending = Omit<ConfirmDialogProps, 'onClose'> | null

const btn = 'rounded-full px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.08em] disabled:opacity-40'

export default function AdminActions({ id, slug, status, deletedAt = null, deletedMessage = null, gdprErased = false, readyForApproval, notReadyReason }: Props) {
  const router = useRouter()
  const [dialog, setDialog] = useState<Pending>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function call(action: string, body: Record<string, unknown>): Promise<{ ok: boolean; error: string | null; json: Record<string, unknown> }> {
    try {
      const res = await fetch(`/api/admin/restaurants/${id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
      if (res.ok && json.ok) return { ok: true, error: null, json }
      return { ok: false, error: String(json.detail ?? json.code ?? `Failed (${res.status})`), json }
    } catch {
      return { ok: false, error: 'Network error. Try again.', json: {} }
    }
  }

  function finish(text: string) {
    setDialog(null)
    setMessage(text)
    router.refresh()
  }

  const open = (d: Pending) => {
    setMessage(null)
    setDialog(d)
  }

  const canApprove = status === 'pending_review' || status === 'onboarding'

  return (
    <div className="mt-4" data-testid="admin-actions">
      <div className="flex flex-wrap items-center gap-2">
        {canApprove && (
          <button
            type="button"
            className={`${btn} bg-[#2e6b2a] text-white`}
            disabled={!readyForApproval || !!deletedAt}
            title={deletedAt ? (deletedMessage ?? undefined) : readyForApproval ? undefined : (notReadyReason ?? undefined)}
            data-testid="action-approve"
            onClick={() =>
              open({
                title: 'Approve and go live?',
                description: `${slug} becomes public, gets a readable link, and the owner receives the go-live email.`,
                confirmLabel: 'Approve and go live',
                onConfirm: async () => {
                  const r = await call('approve', {})
                  if (!r.ok) return r.error
                  finish(`Approved. Live at /r/${String(r.json.slug)}. Go-live email: ${String(r.json.email)}.`)
                  return null
                },
              })
            }
          >
            Approve and go live
          </button>
        )}
        {deletedAt && !gdprErased && (
          <button
            type="button"
            className={`${btn} border border-[#2e6b2a] text-[#2e6b2a]`}
            data-testid="action-restore"
            onClick={() =>
              open({
                title: 'Restore this restaurant?',
                description: 'It is no longer marked as deleted. Its status stays as it is now; restoring does not make it live.',
                confirmLabel: 'Restore',
                typedConfirm: { expected: slug, label: `Type the slug (${slug}) to confirm` },
                onConfirm: async ({ typed }) => {
                  const r = await call('restore', { confirm: typed })
                  if (!r.ok) return r.error
                  finish('Restored. Status unchanged.')
                  return null
                },
              })
            }
          >
            Restore
          </button>
        )}
        {status === 'pending_review' && (
          <button
            type="button"
            className={`${btn} border border-[#b3261e] text-[#b3261e]`}
            data-testid="action-reject"
            onClick={() =>
              open({
                title: 'Send back to the owner?',
                description: 'The restaurant returns to onboarding and the owner gets your reason by email, in their language.',
                confirmLabel: 'Send back',
                danger: true,
                textarea: { label: 'Reason for the owner (required)', max: 500 },
                onConfirm: async ({ text }) => {
                  const r = await call('reject', { reason: text })
                  if (!r.ok) return r.error
                  finish(`Sent back to onboarding. Email: ${String(r.json.email)}.`)
                  return null
                },
              })
            }
          >
            Reject / request changes
          </button>
        )}
        {status === 'live' && (
          <button
            type="button"
            className={`${btn} bg-[#b3261e] text-white`}
            data-testid="action-unpublish"
            onClick={() =>
              open({
                title: 'Unpublish this restaurant?',
                description:
                  'Its booking page, QR codes and takeaway page stop working right away, and the owner cannot sign in to the dashboard until you republish. Existing bookings, orders and payments are not touched. No email is sent.',
                confirmLabel: 'Unpublish',
                danger: true,
                typedConfirm: { expected: slug, label: `Type the slug (${slug}) to confirm` },
                onConfirm: async ({ typed }) => {
                  const r = await call('unpublish', { confirm: typed })
                  if (!r.ok) return r.error
                  finish('Unpublished.')
                  return null
                },
              })
            }
          >
            Unpublish
          </button>
        )}
        {status === 'suspended' && (
          <button
            type="button"
            className={`${btn} bg-[#2e6b2a] text-white`}
            data-testid="action-republish"
            onClick={() =>
              open({
                title: 'Republish this restaurant?',
                description: 'It goes live again with the same link, and the owner can sign in to the dashboard again.',
                confirmLabel: 'Republish',
                onConfirm: async () => {
                  const r = await call('republish', {})
                  if (!r.ok) return r.error
                  finish('Republished.')
                  return null
                },
              })
            }
          >
            Republish
          </button>
        )}
      </div>

      {deletedAt && (
        <p className="mt-2 text-[12px] text-[#a3261c]" data-testid="approve-deleted-note">
          {gdprErased ? "Deleted at the owner's request (GDPR). Cannot be restored." : deletedMessage}
        </p>
      )}
      {canApprove && !readyForApproval && notReadyReason && (
        <p className="mt-2 text-[12px] text-[#8a5a00]" data-testid="approve-blocked">
          Cannot approve yet: {notReadyReason}
        </p>
      )}
      {message && (
        <p className="mt-2 text-[12px] text-[#2e6b2a]" data-testid="action-message">
          {message}
        </p>
      )}

      {dialog && <ConfirmDialog {...dialog} onClose={() => setDialog(null)} />}
    </div>
  )
}
