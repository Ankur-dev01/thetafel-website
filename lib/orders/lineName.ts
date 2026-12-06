// Order lines keep a Dutch name snapshot (`order_items.name_snapshot`, taken
// from menu_items.name_nl when the guest ordered). The English name is read
// live from the linked menu item, so English screens can show it.
//
// Falls back to the Dutch snapshot when the dish has no English name or the
// menu item was deleted since (menu_item_id is then NULL).

export type LocalisableLine = {
  name_snapshot: string
  name_en?: string | null
}

export function orderLineName(line: LocalisableLine, locale: string | null | undefined): string {
  if (locale === 'en' && line.name_en && line.name_en.trim().length > 0) return line.name_en
  return line.name_snapshot
}

/** Supabase embed for the English name of an order line's menu item. */
export const ORDER_LINE_NAME_EN_EMBED = 'menu_item:menu_items(name_en)'

export function nameEnFromEmbed(embed: unknown): string | null {
  const row = Array.isArray(embed) ? embed[0] : embed
  if (!row || typeof row !== 'object') return null
  const v = (row as { name_en?: unknown }).name_en
  return typeof v === 'string' && v.trim().length > 0 ? v : null
}
