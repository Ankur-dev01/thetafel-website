// GET /api/dashboard/qr/table/{tableId}?size=320|640|1024&download=1
// One table's QR code as a PNG, drawn on demand from its link /q/{token} in
// the same style as the onboarding stickers. Owner + manager (settings.qr.edit).
// `download=1` saves it as "qr-tafel-T1.png"; without it the image shows inline
// (the previews in Settings > QR).

import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { resolveFeatureContext, NO_STORE } from '@/lib/dashboard/guests/guard'
import { renderQrPng } from '@/lib/qr/render'
import { isQrToken, qrUrlFor } from '@/lib/qr/token'
import { qrAccentColor, safeFileFragment } from '@/lib/dashboard/qr/tableQrs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SIZES = new Set([320, 640, 1024])

export async function GET(req: NextRequest, { params }: { params: Promise<{ tableId: string }> }) {
  const { tableId } = await params
  if (!UUID_RE.test(tableId)) {
    return NextResponse.json({ ok: false, code: 'invalid_table_id' }, { status: 400, headers: NO_STORE })
  }

  const resolved = await resolveFeatureContext('settings.qr.edit', 'starter')
  if (!resolved.ok) return resolved.response
  const { restaurantId } = resolved.ctx

  const admin = await createSupabaseServerClientAdmin()
  const [{ data: table }, { data: restaurant }] = await Promise.all([
    admin
      .from('restaurant_tables')
      .select('id, label, qr_token')
      .eq('id', tableId)
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null)
      .maybeSingle<{ id: string; label: string; qr_token: string | null }>(),
    admin
      .from('restaurants')
      .select('qr_widget_accent_color')
      .eq('id', restaurantId)
      .maybeSingle<{ qr_widget_accent_color: string | null }>(),
  ])
  if (!table) {
    return NextResponse.json({ ok: false, code: 'table_not_found' }, { status: 404, headers: NO_STORE })
  }
  if (!isQrToken(table.qr_token)) {
    return NextResponse.json({ ok: false, code: 'qr_not_generated' }, { status: 409, headers: NO_STORE })
  }

  const sp = req.nextUrl.searchParams
  const requested = Number(sp.get('size') ?? '1024')
  const sizePx = SIZES.has(requested) ? requested : 1024
  const download = sp.get('download') === '1'

  const png = await renderQrPng(qrUrlFor(table.qr_token), {
    accentColor: qrAccentColor(restaurant?.qr_widget_accent_color),
    // The printed label is guest-facing and stays Dutch, like the onboarding stickers.
    label: `Tafel ${table.label}`,
    sizePx,
  })

  const filename = `qr-tafel-${safeFileFragment(table.label)}.png`
  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${filename}"`,
      // Short private cache: previews don't redraw on every visit, and a new
      // accent colour shows within minutes.
      'Cache-Control': 'private, max-age=300',
    },
  })
}
