import { getLocale, getTranslations } from 'next-intl/server'
import StatusPage, { statusButtonStyle } from '@/components/site/StatusPage'

// Branded 404 for notFound() thrown inside localized pages (LAUNCH-2 U4). Unknown URLs are handled by
// app/not-found.tsx (same look) — deliberately no catch-all route here, so an unknown URL and the
// /admin gate's 404 render identically. Next.js answers 404 and adds <meta name="robots" content="noindex">.
// The restaurant 404 (r/[slug]/not-found.tsx) stays as it is.
export default async function LocaleNotFound() {
  const locale = await getLocale()
  const t = await getTranslations('sitePages.notFound')
  return (
    <StatusPage headline={t('headline')} body={t('body')}>
      <a href={locale === 'en' ? '/en' : '/'} style={statusButtonStyle}>
        {t('home')}
      </a>
    </StatusPage>
  )
}
