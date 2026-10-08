'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import ConfirmDialog from './ConfirmDialog'

type FlagKey = 'ordering_paused' | 'bookings_paused'

const FLAGS: { key: FlagKey; label: string; paused: string; open: string }[] = [
  { key: 'ordering_paused', label: 'Online ordering', paused: 'PAUSED: no new QR or takeaway orders anywhere', open: 'Open' },
  { key: 'bookings_paused', label: 'Online booking', paused: 'PAUSED: no new bookings anywhere', open: 'Open' },
]

export default function KillSwitchBar({ initial }: { initial: Record<FlagKey, boolean> }) {
  const router = useRouter()
  const [flags, setFlags] = useState(initial)
  const [target, setTarget] = useState<FlagKey | null>(null)

  const targetFlag = FLAGS.find((f) => f.key === target) ?? null
  const turningOn = targetFlag ? !flags[targetFlag.key] : false

  return (
    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="kill-switch-bar">
      {FLAGS.map((f) => {
        const paused = flags[f.key]
        return (
          <div
            key={f.key}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
              paused ? 'border-[#e8b4ae] bg-[#fbe9e7]' : 'border-[#bfdcba] bg-[#eaf5e8]'
            }`}
            data-testid={`kill-${f.key}`}
            data-paused={paused ? 'true' : 'false'}
          >
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5f5846]">{f.label}</div>
              <div className={`text-[14px] font-semibold ${paused ? 'text-[#a3261c]' : 'text-[#2e6b2a]'}`} data-testid={`kill-state-${f.key}`}>
                {paused ? f.paused : f.open}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTarget(f.key)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] ${
                paused ? 'bg-[#2e6b2a] text-white' : 'bg-[#b3261e] text-white'
              }`}
              data-testid={`kill-toggle-${f.key}`}
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
          </div>
        )
      })}

      {targetFlag && (
        <ConfirmDialog
          title={turningOn ? `Pause ${targetFlag.label.toLowerCase()} on the whole platform?` : `Resume ${targetFlag.label.toLowerCase()}?`}
          description={
            turningOn
              ? 'Guests on every restaurant get a "temporarily unavailable" message and the server refuses new ones. Existing orders and bookings, payments in progress, refunds and the dashboards keep working.'
              : 'New orders and bookings are accepted again on every restaurant.'
          }
          confirmLabel={turningOn ? 'Pause' : 'Resume'}
          danger={turningOn}
          typedConfirm={{ expected: turningOn ? 'PAUSE' : 'RESUME', label: `Type ${turningOn ? 'PAUSE' : 'RESUME'} to confirm` }}
          onClose={() => setTarget(null)}
          onConfirm={async ({ typed }) => {
            try {
              const res = await fetch('/api/admin/kill-switch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ flag: targetFlag.key, enabled: turningOn, confirm: typed }),
              })
              const json = (await res.json().catch(() => ({}))) as { ok?: boolean; flags?: Record<FlagKey, boolean>; detail?: string; code?: string }
              if (!res.ok || !json.ok) return json.detail ?? json.code ?? `Failed (${res.status})`
              if (json.flags) setFlags(json.flags)
              setTarget(null)
              router.refresh()
              return null
            } catch {
              return 'Network error. Try again.'
            }
          }}
        />
      )}
    </div>
  )
}
