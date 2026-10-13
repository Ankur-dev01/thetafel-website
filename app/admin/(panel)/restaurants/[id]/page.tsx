import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { requirePlatformAdmin } from '@/lib/admin/auth'
import { adminAudit } from '@/lib/admin/audit'
import { getRestaurantDetail, STATUS_LABEL } from '@/lib/admin/restaurants'
import { approvalReadiness, deletedMessage, GDPR_RESTORE_MESSAGE, ownerErasedByGdpr } from '@/lib/admin/actions'
import AdminActions from './AdminActions'
import { fmtDate, fmtDateTime, fmtEuros, STATUS_TONE } from '@/lib/admin/format'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { PRODUCTION_ORIGIN } from '@/lib/url/publicOrigin'
import { loadMonthFees } from '@/lib/fees/query'
import { addMonths, amsterdamMonthOf } from '@/lib/fees/summary'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function Card({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="rounded-xl border border-[#f0e8d8] bg-white p-4" data-testid={testId}>
      <h2 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#8c8577]">{title}</h2>
      <div className="mt-3 text-[13px]">{children}</div>
    </section>
  )
}

function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[200px_1fr]">
      {items.map((i) => (
        <div key={i.label} className="contents">
          <dt className="text-[#8c8577]">{i.label}</dt>
          <dd className="break-words">{i.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-[12px]">
        <thead className="text-[10px] uppercase tracking-[0.08em] text-[#8c8577]">
          <tr>
            {head.map((h) => (
              <th key={h} className="py-1.5 pr-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={head.length} className="py-3 text-[#8c8577]">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((cells, i) => (
            <tr key={i} className="border-t border-[#f6f0e3]">
              {cells.map((c, j) => (
                <td key={j} className="py-1.5 pr-3">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default async function AdminRestaurantPage({ params }: { params: Promise<{ id: string }> }) {
  // Gate first, in the page (see the rule in (panel)/page.tsx).
  const ctx = await requirePlatformAdmin()

  const { id } = await params
  if (!UUID.test(id)) notFound()

  const admin = await createSupabaseServerClientAdmin()
  const d = await getRestaurantDetail(admin, id)
  if (!d) notFound()

  await adminAudit(admin, { adminUserId: ctx.userId, action: 'admin.view_restaurant', restaurantId: id, details: { slug: d.restaurant.slug } })
  const readiness = await approvalReadiness(admin, {
    id,
    status: d.restaurant.status,
    current_onboarding_step: (d.restaurant as Record<string, unknown>).current_onboarding_step as number | null,
  })

  const gdprErased = d.deletedAt ? await ownerErasedByGdpr(admin, id) : false
  const thisMonth = amsterdamMonthOf(new Date())
  const lastMonth = addMonths(thisMonth, -1)
  const [feesThis, feesLast] = await Promise.all([
    loadMonthFees(admin, id, thisMonth),
    loadMonthFees(admin, id, lastMonth),
  ])

  const r = d.restaurant as Record<string, unknown>
  const s = (k: string) => (r[k] === null || r[k] === undefined || r[k] === '' ? null : String(r[k]))
  const address = [
    [s('legal_address_street'), s('legal_address_house_number'), s('legal_address_house_letter'), s('legal_address_house_number_addition')].filter(Boolean).join(' '),
    [s('legal_address_postcode'), s('legal_address_city')].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <div data-testid="admin-restaurant" data-restaurant-id={id}>
      <Link href="/admin" className="text-[12px] uppercase tracking-[0.08em] text-[#8c8577] hover:text-[#1e1508]">
        &larr; All restaurants
      </Link>

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-[22px] font-semibold" data-testid="admin-restaurant-name">
          {d.restaurant.name}
        </h1>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${STATUS_TONE[d.restaurant.status] ?? 'bg-[#eee9df] text-[#5f5846]'}`}
          data-testid="admin-restaurant-status"
          data-status={d.restaurant.status}
        >
          {STATUS_LABEL[d.restaurant.status] ?? d.restaurant.status}
        </span>
        {d.restaurant.status === 'live' && (
          <a href={`${PRODUCTION_ORIGIN}/r/${d.restaurant.slug}`} target="_blank" rel="noreferrer" className="text-[12px] text-[#8c8577] underline">
            {PRODUCTION_ORIGIN.replace('https://', '')}/r/{d.restaurant.slug}
          </a>
        )}
      </div>

      {d.deletedAt && (
        <p className="mt-3 rounded-lg border border-[#e8b4ae] bg-[#fbe9e7] px-3 py-2 text-[13px] text-[#a3261c]" data-testid="deleted-banner">
          {gdprErased ? GDPR_RESTORE_MESSAGE : deletedMessage(d.deletedAt)}
        </p>
      )}

      <AdminActions
        id={id}
        slug={d.restaurant.slug}
        status={d.restaurant.status}
        deletedAt={d.deletedAt}
        deletedMessage={d.deletedAt ? deletedMessage(d.deletedAt) : null}
        gdprErased={gdprErased}
        readyForApproval={readiness.ready}
        notReadyReason={readiness.reason}
      />

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Business" testId="card-business">
          <Facts
            items={[
              { label: 'Display name', value: s('display_name') },
              { label: 'Legal name', value: [s('legal_name'), s('legal_form')].filter(Boolean).join(' · ') || null },
              { label: 'Trade name', value: s('trade_name') },
              { label: 'Slug', value: d.restaurant.slug },
              { label: 'Owner (login)', value: d.ownerEmail },
              { label: 'Contact email', value: s('contact_email') },
              { label: 'Contact phone', value: s('contact_phone') },
              { label: 'Website', value: s('website') },
              { label: 'Cuisine', value: s('cuisine_type') },
              { label: 'KVK', value: [s('kvk_number'), s('kvk_verified_at') ? `verified ${fmtDate(s('kvk_verified_at'))}` : 'not verified'].filter(Boolean).join(' · ') },
              { label: 'BTW', value: s('btw_number') },
              { label: 'Director', value: s('director_name') },
              { label: 'SBI', value: s('sbi_code') },
              { label: 'Address', value: address || null },
              { label: 'Created', value: fmtDateTime(s('created_at')) },
            ]}
          />
        </Card>

        <Card title="Onboarding answers" testId="card-onboarding">
          <Facts items={d.onboarding.map((o) => ({ label: o.label, value: o.value }))} />
        </Card>

        <Card title="Staff" testId="card-staff">
          <Table
            head={['Name', 'Role', 'Active', 'Language', 'Last active']}
            empty="No staff rows."
            rows={d.staff.map((m) => [m.name, m.role, m.active ? 'yes' : 'no', m.language ?? '—', fmtDateTime(m.lastActive)])}
          />
        </Card>

        <Card title="Mollie" testId="card-mollie">
          <Facts
            items={[
              { label: 'Status', value: d.mollie.status ?? 'not started' },
              { label: 'Connection started', value: fmtDateTime(d.mollie.initiatedAt) },
              { label: 'Verified', value: fmtDateTime(d.mollie.verifiedAt) },
              { label: 'Organisation id', value: d.mollie.organizationId },
            ]}
          />
        </Card>

        <Card title="Transaction fees (5%)" testId="card-fees">
          <Table
            head={['Month', 'Collected', 'Credited back', 'Net', 'Orders']}
            empty="No fees."
            rows={[
              [thisMonth + ' (this month)', fmtEuros(feesThis.totals.collectedCents), fmtEuros(feesThis.totals.reversedCents), fmtEuros(feesThis.totals.netCents), String(feesThis.rows.length)],
              [lastMonth + ' (last month)', fmtEuros(feesLast.totals.collectedCents), fmtEuros(feesLast.totals.reversedCents), fmtEuros(feesLast.totals.netCents), String(feesLast.rows.length)],
            ]}
          />
        </Card>

        <Card title="Subscription" testId="card-subscription">
          <Table
            head={['Plan', 'Status', 'Monthly', 'Trial ends', 'Period end', 'Cancelled']}
            empty="No subscription."
            rows={d.subscriptions.map((x) => [x.tier, x.status, fmtEuros(x.monthlyCents), fmtDate(x.trialEndsAt), fmtDate(x.periodEnd), fmtDate(x.cancelledAt)])}
          />
        </Card>

        <Card title="Invoices and platform payments" testId="card-invoices">
          <Table
            head={['Invoice', 'Kind', 'Status', 'Amount', 'Paid', 'Created']}
            empty="No platform payments yet."
            rows={d.invoices.map((p) => [p.invoiceNumber ?? '—', p.kind, p.status, fmtEuros(p.amountCents, p.currency), fmtDate(p.paidAt), fmtDate(p.createdAt)])}
          />
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Last 50 bookings (first name only)" testId="card-bookings">
          <Table
            head={['Ref', 'Slot', 'Party', 'Status', 'Source', 'Guest']}
            empty="No bookings."
            rows={d.bookings.map((b) => [b.ref, fmtDateTime(b.slot), b.partySize, b.status, b.source ?? '—', b.firstName])}
          />
        </Card>
        <Card title="Last 50 orders (first name only)" testId="card-orders">
          <Table
            head={['Ref', 'Type', 'Status', 'Payment', 'Total', 'Created', 'Guest']}
            empty="No orders."
            rows={d.orders.map((o) => [o.ref, o.type, o.status, o.paymentStatus, fmtEuros(o.totalCents), fmtDateTime(o.createdAt), o.firstName])}
          />
        </Card>
      </div>

      <div className="mt-4">
        <Card title="Recent dashboard activity" testId="card-activity">
          <Table
            head={['When', 'Event', 'Staff member']}
            empty="No dashboard activity."
            rows={d.activity.map((a) => [fmtDateTime(a.at), a.event, a.who ?? '—'])}
          />
        </Card>
      </div>
    </div>
  )
}
