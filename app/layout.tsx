import type { Metadata } from 'next'
import { Raleway, Jost } from 'next/font/google'
import PlausibleLoader from '@/components/consent/PlausibleLoader'
import { PRODUCTION_ORIGIN } from '@/lib/url/publicOrigin'
import { APP_VIEW_SCRIPT } from '@/lib/appView/appView'
import { requestLocale } from '@/lib/i18n/requestLocale'
import nl from '@/messages/nl.json'
import en from '@/messages/en.json'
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

// Title + description in the request's language. This is what the root not-found page (unknown URLs,
// and the /admin gate's 404 — which must look exactly like any other 404) and the few routes outside
// app/[locale] get. Localized pages add Open Graph / Twitter tags in app/[locale]/layout.tsx.
export async function generateMetadata(): Promise<Metadata> {
  const { meta } = (await requestLocale()) === 'en' ? en : nl
  return {
    title: meta.title,
    description: meta.description,
    metadataBase: new URL(PRODUCTION_ORIGIN),
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const lang = await requestLocale()
  return (
    <html lang={lang} className={`${raleway.variable} ${jost.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        {/* Pages opened from the mobile app: hides menus and billing links (sets <html data-app-view>,
            hence suppressHydrationWarning above). */}
        <script dangerouslySetInnerHTML={{ __html: APP_VIEW_SCRIPT }} />
        {children}
      </body>
      <PlausibleLoader />
    </html>
  )
}
