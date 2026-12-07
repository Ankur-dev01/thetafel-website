import 'server-only'

import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { isQrToken } from '@/lib/qr/token'

/**
 * Table QR codes for the dashboard (Settings > QR). A table's code is just its
 * link `/q/{qr_token}`, drawn on demand in the same style as the onboarding
 * stickers (lib/qr/render.ts), so nothing has to be "generated" or stored
 * first: every table with a token has a working code.
 */

export type TableQr = {
  id: string
  label: string
  zoneName: string | null
  isQrEnabled: boolean
  /** null when the table has no usable token yet. */
  qrToken: string | null
}

const naturalCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

export const DEFAULT_QR_ACCENT = '#d4820a'

export function qrAccentColor(raw: unknown): string {
  return typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : DEFAULT_QR_ACCENT
}

/** All live tables of a restaurant, ordered by zone then label (T2 before T10). */
export async function listTableQrs(restaurantId: string): Promise<TableQr[]> {
  const admin = await createSupabaseServerClientAdmin()
  const [{ data: zones, error: zErr }, { data: tables, error: tErr }] = await Promise.all([
    admin.from('zones').select('id, name, display_order').eq('restaurant_id', restaurantId).is('deleted_at', null),
    admin
      .from('restaurant_tables')
      .select('id, zone_id, label, is_qr_enabled, qr_token')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null),
  ])
  if (zErr) throw zErr
  if (tErr) throw tErr

  const zoneById = new Map((zones ?? []).map((z) => [z.id as string, z as { name: string; display_order: number }]))
  return (tables ?? [])
    .map((t) => {
      const zone = t.zone_id ? zoneById.get(t.zone_id as string) : undefined
      return {
        id: t.id as string,
        label: t.label as string,
        zoneName: zone?.name ?? null,
        zoneOrder: zone?.display_order ?? Number.MAX_SAFE_INTEGER,
        isQrEnabled: t.is_qr_enabled === true,
        qrToken: isQrToken(t.qr_token as string | null) ? (t.qr_token as string) : null,
      }
    })
    .sort((a, b) => a.zoneOrder - b.zoneOrder || naturalCollator.compare(a.label, b.label))
    .map((t) => ({ id: t.id, label: t.label, zoneName: t.zoneName, isQrEnabled: t.isQrEnabled, qrToken: t.qrToken }))
}

/** Filesystem-safe fragment for a download name: "Terras 2" -> "Terras-2". */
export function safeFileFragment(label: string | null | undefined, fallback = 'tafel'): string {
  if (!label) return fallback
  const cleaned = label
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return cleaned.length > 0 ? cleaned.slice(0, 60) : fallback
}
