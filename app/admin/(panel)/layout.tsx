import Link from 'next/link'
import type { ReactNode } from 'react'
import { requirePlatformAdmin } from '@/lib/admin/auth'

export const dynamic = 'force-dynamic'

/**
 * Everything under /admin except /admin/mfa. The gate runs here, ABOVE any admin chrome:
 * a non-admin or signed-out visitor gets the default Next 404 (notFound() from a layout renders
 * the root not-found), an admin without aal2 is sent to /admin/mfa.
 */
export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const ctx = await requirePlatformAdmin()

  return (
    <div className="min-h-screen bg-[#fdfaf5] text-[#1e1508]" style={{ fontFamily: 'var(--font-jost), Jost, sans-serif' }}>
      <title>The Tafel admin</title>
      <meta name="robots" content="noindex, nofollow" />
      <header className="border-b border-[#f0e8d8] bg-white">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/admin" className="text-[15px] font-semibold tracking-tight">
              The Tafel <span className="text-[#d4820a]">admin</span>
            </Link>
            <nav className="flex items-center gap-4 text-[13px] text-[#8c8577]" aria-label="Admin navigation">
              <Link href="/admin" className="hover:text-[#1e1508]">
                Restaurants
              </Link>
              <Link href="/admin/audit" className="hover:text-[#1e1508]">
                Audit log
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-[#8c8577]">
            <span data-testid="admin-email">{ctx.email}</span>
            <Link href="/dashboard" className="hover:text-[#1e1508]">
              Dashboard
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 py-6">{children}</main>
    </div>
  )
}
