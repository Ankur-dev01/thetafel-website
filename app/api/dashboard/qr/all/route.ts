// GET /api/dashboard/qr/all
// Every table's QR code in one ZIP, one print-ready PNG per table, named by
// area and table ("Terras/qr-tafel-T1.png"). Owner + manager (settings.qr.edit).

import { NextResponse } from 'next/server'
import { zipSync } from 'fflate'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { resolveFeatureContext, NO_STORE } from '@/lib/dashboard/guests/guard'
import { renderQrPng } from '@/lib/qr/render'
import { qrUrlFor } from '@/lib/qr/token'
import { listTableQrs, qrAccentColor, safeFileFragment } from '@/lib/dashboard/qr/tableQrs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET() {
  const resolved = await resolveFeatureContext('settings.qr.edit', 'starter')
  if (!resolved.ok) return resolved.response
  const { restaurantId } = resolved.ctx

  const admin = await createSupabaseServerClientAdmin()
  const [tables, { data: restaurant }] = await Promise.all([
    listTableQrs(restaurantId),
    admin
      .from('restaurants')
      .select('slug, qr_widget_accent_color')
      .eq('id', restaurantId)
      .maybeSingle<{ slug: string | null; qr_widget_accent_color: string | null }>(),
  ])

  const withCode = tables.filter((t) => t.qrToken)
  if (withCode.length === 0) {
    return NextResponse.json({ ok: false, code: 'no_qr_codes' }, { status: 404, headers: NO_STORE })
  }

  const accentColor = qrAccentColor(restaurant?.qr_widget_accent_color)
  const zoneCount = new Set(withCode.map((t) => t.zoneName ?? '')).size
  const files: Record<string, Uint8Array> = {}

  // A few at a time: each PNG is drawn with sharp.
  for (let i = 0; i < withCode.length; i += 6) {
    await Promise.all(
      withCode.slice(i, i + 6).map(async (t) => {
        const png = await renderQrPng(qrUrlFor(t.qrToken!), { accentColor, label: `Tafel ${t.label}` })
        const folder = zoneCount > 1 && t.zoneName ? `${safeFileFragment(t.zoneName, 'zaal')}/` : ''
        let name = `${folder}qr-tafel-${safeFileFragment(t.label)}.png`
        // Two tables can share a label in different areas of a one-folder ZIP.
        for (let n = 2; files[name]; n++) name = `${folder}qr-tafel-${safeFileFragment(t.label)}-${n}.png`
        files[name] = new Uint8Array(png)
      }),
    )
  }

  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date())
  const slug = (restaurant?.slug ?? 'restaurant').replace(/[^a-z0-9_-]/gi, '')
  const zip = zipSync(files, { level: 0 }) // PNGs are already compressed

  return new NextResponse(new Uint8Array(zip), {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="qr-codes-${slug}-${day}.zip"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
