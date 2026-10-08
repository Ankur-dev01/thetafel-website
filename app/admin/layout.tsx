import type { ReactNode } from 'react'

// No `metadata` export here, on purpose: a title or robots tag at this level would also appear in the
// 404 that strangers get for /admin, which would reveal that the page exists. The gated pages render
// their own <title> and noindex tag (see (panel)/layout.tsx and mfa/page.tsx), and robots.txt
// disallows /admin. This layout renders no DOM of its own.
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
