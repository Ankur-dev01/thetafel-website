import type { Metadata } from 'next'
import StatusPage, { statusButtonStyle } from '@/components/site/StatusPage'
import { requestLocale } from '@/lib/i18n/requestLocale'
import nl from '@/messages/nl.json'
import en from '@/messages/en.json'

// Site-wide 404 for every URL no route matches (LAUNCH-2 U4), in the request's language (/en/… is
// English). Also what the /admin gate renders for strangers, so an /admin 404 is identical to any other
// Dutch 404 — keep this page free of anything admin-specific. Next.js answers 404; the noindex tag is
// set below. Renders outside app/[locale], so no next-intl provider:
// strings come straight from the message files.
// Explicit, because on Vercel an unmatched URL is rendered without the noindex tag Next.js injects
// locally (seen on production 2026-11-26).
export const metadata: Metadata = { robots: { index: false } }

export default async function NotFound() {
  const locale = await requestLocale()
  const t = (locale === 'en' ? en : nl).sitePages.notFound
  return (
    <StatusPage headline={t.headline} body={t.body}>
      <a href={locale === 'en' ? '/en' : '/'} style={statusButtonStyle}>
        {t.home}
      </a>
    </StatusPage>
  )
}
