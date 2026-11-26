import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { Raleway, Jost } from 'next/font/google'
import PlausibleLoader from '@/components/consent/PlausibleLoader'
import { PRODUCTION_ORIGIN } from '@/lib/url/publicOrigin'
import nl from '@/messages/nl.json'
import './globals.css'

const raleway = Raleway({
  subsets: ['latin'],
  weight: ['900'],
  variable: '--font-raleway',
  display: 'swap',
})

const jost = Jost({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-jost',
  display: 'swap',
})

// Fallback for the few routes outside app/[locale] (/admin, /q/…). Every localized page gets its
// title, description, Open Graph and Twitter tags from app/[locale]/layout.tsx (messages `meta.*`).
export const metadata: Metadata = {
  title: nl.meta.title,
  description: nl.meta.description,
  metadataBase: new URL(PRODUCTION_ORIGIN),
}

// The next-intl middleware (proxy.ts) stores the locale it resolved for this request in this request
// header (it is how next-intl's own getLocale() finds it). Routes it does not handle (/admin) have no
// header and stay Dutch. Read directly instead of via getLocale(), because i18n.ts calls notFound()
// when no locale is set, which would 404 those routes.
const LOCALE_HEADER = 'X-NEXT-INTL-LOCALE'

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const lang = (await headers()).get(LOCALE_HEADER) === 'en' ? 'en' : 'nl'
  return (
    <html lang={lang} className={`${raleway.variable} ${jost.variable}`} data-scroll-behavior="smooth">
      <body>{children}</body>
      <PlausibleLoader />
    </html>
  )
}
