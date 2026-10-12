import Link from 'next/link'
import { requirePlatformAdmin } from '@/lib/admin/auth'
import { adminAudit } from '@/lib/admin/audit'
import { listRestaurants, STATUS_LABEL } from '@/lib/admin/restaurants'
import { fmtDate, STATUS_TONE } from '@/lib/admin/format'
import { readKillSwitches } from '@/lib/admin/actions'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import KillSwitchBar from './KillSwitchBar'

export const dynamic = 'force-dynamic'

const STATUS_FILTERS = ['pending_review', 'live', 'onboarding', 'suspended', 'cancelled'] as const

export default async function AdminHomePage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  // RULE for every admin page: run the gate FIRST, in the page itself. Next renders a page in
  // parallel with its layout, so relying on the layout's gate alone could let page output (and data)
  // reach the response of a stranger. A page that awaits the gate itself never produces any.
  const ctx = await requirePlatformAdmin()

  const sp = await searchParams
  const q = (sp.q ?? '').trim().slice(0, 100)
  const status = STATUS_FILTERS.includes(sp.status as (typeof STATUS_FILTERS)[number]) ? (sp.status as string) : ''

  const admin = await createSupabaseServerClientAdmin()
  const [{ rows, pendingCount, statusCounts }, switches] = await Promise.all([listRestaurants(admin, { q, status }), readKillSwitches(admin)])
  await adminAudit(admin, { adminUserId: ctx.userId, action: 'admin.list', details: { q, status, results: rows.length } })

  return (
    <section data-testid="admin-home">
      <KillSwitchBar initial={switches} />

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[22px] font-semibold">Restaurants</h1>
        {pendingCount > 0 && (
          <Link
            href="/admin?status=pending_review"
            className="rounded-full bg-[#d4820a] px-3 py-1 text-[12px] font-semibold text-[#1e1508]"
            data-testid="pending-badge"
          >
            {pendingCount} pending review
          </Link>
        )}
      </div>

      <form method="get" className="mt-4 flex flex-wrap items-center gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search name, slug, owner email, KVK"
          className="w-full max-w-[360px] rounded-lg border border-[#e4dbc8] bg-white px-3 py-2 text-[13px] outline-none focus:border-[#d4820a]"
          data-testid="admin-search"
        />
        <select name="status" defaultValue={status} className="rounded-lg border border-[#e4dbc8] bg-white px-3 py-2 text-[13px]" data-testid="admin-status">
          <option value="">All statuses</option>
          {STATUS_FILTERS.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]} ({statusCounts[s] ?? 0})
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-full bg-[#1e1508] px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#fdfaf5]">
          Search
        </button>
        {(q || status) && (
          <Link href="/admin" className="text-[12px] text-[#8c8577] underline">
            Clear
          </Link>
        )}
      </form>

      <div className="mt-5 overflow-x-auto rounded-xl border border-[#f0e8d8] bg-white">
        <table className="w-full min-w-[980px] text-left text-[13px]" data-testid="admin-table">
          <thead className="border-b border-[#f0e8d8] bg-[#faf6ee] text-[11px] uppercase tracking-[0.08em] text-[#8c8577]">
            <tr>
              <th className="px-3 py-2">Restaurant</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Owner</th>
              <th className="px-3 py-2">City</th>
              <th className="px-3 py-2">Created</th>
              <th className="px-3 py-2">KVK</th>
              <th className="px-3 py-2">Mollie</th>
              <th className="px-3 py-2">Plan</th>
              <th className="px-3 py-2 text-right">Bookings 30d</th>
              <th className="px-3 py-2 text-right">Orders 30d</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-6 text-center text-[#8c8577]">
                  No restaurants match.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-[#f6f0e3] last:border-0 hover:bg-[#fdfaf5]" data-testid={`admin-row-${r.slug}`}>
                <td className="px-3 py-2">
                  <Link href={`/admin/restaurants/${r.id}`} className="font-semibold text-[#1e1508] underline-offset-2 hover:underline">
                    {r.name}
                  </Link>
                  <div className="text-[11px] text-[#8c8577]">{r.slug}</div>
                  {r.deletedAt && (
                    <span className="mt-1 inline-block rounded-full bg-[#f8e0dd] px-2 py-0.5 text-[10px] font-semibold text-[#a3261c]" data-testid={`deleted-${r.slug}`}>
                      Deleted {fmtDate(r.deletedAt)}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[r.status] ?? 'bg-[#eee9df] text-[#5f5846]'}`}>
                    {STATUS_LABEL[r.status] ?? r.status}
                  </span>
                </td>
                <td className="px-3 py-2">{r.ownerEmail ?? '—'}</td>
                <td className="px-3 py-2">{r.city ?? '—'}</td>
                <td className="px-3 py-2 whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                <td className="px-3 py-2">{r.kvk ?? '—'}</td>
                <td className="px-3 py-2">{r.mollieConnected ? 'connected' : r.mollieStatus ? r.mollieStatus.replace(/_/g, ' ') : 'no'}</td>
                <td className="px-3 py-2">{r.plan ? `${r.plan}${r.subscriptionStatus ? ` · ${r.subscriptionStatus}` : ''}` : '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.bookings30}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.orders30}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
