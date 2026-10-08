import Link from 'next/link'
import { requirePlatformAdmin } from '@/lib/admin/auth'
import { adminAudit } from '@/lib/admin/audit'
import { latestAdminAudit } from '@/lib/admin/restaurants'
import { fmtDateTime } from '@/lib/admin/format'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function AdminAuditPage() {
  // Gate first, in the page (see the rule in (panel)/page.tsx).
  const ctx = await requirePlatformAdmin()

  const admin = await createSupabaseServerClientAdmin()
  const rows = await latestAdminAudit(admin, 200)
  // Looking at the audit log is itself logged (after reading, so the view does not list itself).
  await adminAudit(admin, { adminUserId: ctx.userId, action: 'admin.view_audit', details: { rows: rows.length } })

  return (
    <section data-testid="admin-audit">
      <h1 className="text-[22px] font-semibold">Audit log</h1>
      <p className="mt-1 text-[13px] text-[#8c8577]">Every admin view and action. Latest 200.</p>

      <div className="mt-4 overflow-x-auto rounded-xl border border-[#f0e8d8] bg-white">
        <table className="w-full min-w-[760px] text-left text-[13px]">
          <thead className="border-b border-[#f0e8d8] bg-[#faf6ee] text-[11px] uppercase tracking-[0.08em] text-[#8c8577]">
            <tr>
              <th className="px-3 py-2">When</th>
              <th className="px-3 py-2">Admin</th>
              <th className="px-3 py-2">Action</th>
              <th className="px-3 py-2">Restaurant</th>
              <th className="px-3 py-2">Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-[#8c8577]">
                  Nothing logged yet.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-[#f6f0e3] last:border-0" data-action={r.action}>
                <td className="px-3 py-2 whitespace-nowrap">{fmtDateTime(r.at)}</td>
                <td className="px-3 py-2">{r.admin}</td>
                <td className="px-3 py-2 font-mono text-[12px]">{r.action}</td>
                <td className="px-3 py-2">
                  {r.restaurant && r.restaurantId ? (
                    <Link href={`/admin/restaurants/${r.restaurantId}`} className="underline underline-offset-2">
                      {r.restaurant.name}
                    </Link>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-3 py-2 text-[12px] text-[#8c8577]">
                  <code className="break-all">{Object.keys(r.details ?? {}).length ? JSON.stringify(r.details) : ''}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
