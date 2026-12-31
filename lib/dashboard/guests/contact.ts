// Which name and phone a restaurant sees for a guest. Pure, so it can be unit tested.

export type ContactRow = { guest_name: string | null; guest_phone: string | null; created_at: string }
export type GuestContact = { name: string; phone: string | null }

/** Name and phone as last given at this restaurant (newest booking or order that has them). */
export function latestContact(rows: ContactRow[]): GuestContact {
  const newestFirst = [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  return {
    name: newestFirst.find((r) => r.guest_name)?.guest_name ?? '',
    phone: newestFirst.find((r) => r.guest_phone)?.guest_phone ?? null,
  }
}

/** Case-insensitive match on name, e-mail or phone. An empty search matches everyone. */
export function guestMatchesSearch(g: { name: string; email: string | null; phone: string | null }, search: string): boolean {
  const q = search.replace(/\s+/g, ' ').trim().slice(0, 80).toLowerCase()
  if (!q) return true
  if (g.name.toLowerCase().includes(q) || g.email?.toLowerCase().includes(q)) return true
  if (!g.phone) return false
  const digits = q.replace(/\D/g, '')
  return g.phone.includes(q) || (digits.length >= 3 && g.phone.includes(digits))
}
