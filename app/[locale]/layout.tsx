import type { Metadata } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { ModalProvider } from '@/components/ui/ModalContext'
import CookieBanner from '@/components/consent/CookieBanner'
import HtmlLang from '@/components/HtmlLang'

const locales = ['nl', 'en']

// Shared title / description / social tags for every localized page, in the page's own language
// (LAUNCH-2 U3). Pages override `title` (and add hreflang via lib/seo/alternates.ts) where needed.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  if (!locales.includes(locale)) return {}
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    title: t('title'),
    description: t('description'),
    openGraph: {
      title: t('ogTitle'),
      description: t('ogDescription'),
      siteName: 'The Tafel',
      locale: locale === 'en' ? 'en_GB' : 'nl_NL',
      type: 'website',
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: t('ogImageAlt') }],
    },
    twitter: {
      card: 'summary_large_image',
      title: t('ogTitle'),
      description: t('ogDescription'),
      images: ['/og-image.png'],
    },
  }
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params

  if (!locales.includes(locale)) notFound()

  const messages = await getMessages()

  return (
    <NextIntlClientProvider messages={messages}>
      <HtmlLang />
      <ModalProvider>
        {children}
      </ModalProvider>
      <CookieBanner />
    </NextIntlClientProvider>
  )
}