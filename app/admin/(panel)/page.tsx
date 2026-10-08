import { requirePlatformAdmin } from '@/lib/admin/auth'

export const dynamic = 'force-dynamic'

export default async function AdminHomePage() {
  // RULE for every admin page: run the gate FIRST, in the page itself. Next renders a page in
  // parallel with its layout, so relying on the layout's gate alone could let page output (and data)
  // reach the response of a stranger. A page that awaits the gate itself never produces any.
  await requirePlatformAdmin()

  return (
    <section data-testid="admin-home">
      <h1 className="text-[22px] font-semibold">Restaurants</h1>
      <p className="mt-2 text-[13px] text-[#8c8577]">Overview coming up.</p>
    </section>
  )
}
