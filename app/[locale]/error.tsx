'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import StatusPage, { statusButtonStyle, statusSecondaryButtonStyle } from '@/components/site/StatusPage'

// Route-level error page for the localized tree (LAUNCH-2 U4). Reports to Sentry exactly like
// app/global-error.tsx and never shows the error message or stack to the visitor.
// "Try again" calls retry() (Next.js 16: re-fetches and re-renders the segment, which is what
// recovers from a server-side failure; reset() only re-renders what is already on the client).
export default function LocaleError({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  const t = useTranslations('sitePages.error')
  const locale = useLocale()

  return (
    <StatusPage headline={t('headline')} body={t('body')}>
      <button type="button" onClick={() => retry()} style={statusButtonStyle}>
        {t('retry')}
      </button>
      <a href={locale === 'en' ? '/en' : '/'} style={statusSecondaryButtonStyle}>
        {t('home')}
      </a>
    </StatusPage>
  )
}
