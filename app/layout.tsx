import type { Metadata } from 'next'
import { Raleway, Jost } from 'next/font/google'
import PlausibleLoader from '@/components/consent/PlausibleLoader'
import { PRODUCTION_ORIGIN } from '@/lib/url/publicOrigin'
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

export const metadata: Metadata = {
  title: 'The Tafel — Gratis boekingssysteem voor restaurants | thetafel.nl',
  description:
    'Gratis boekingssysteem voor Nederlandse restaurants. Gasten betalen vooraf, jij krijgt je geld voor de service. Geen commissie. Alle gastgegevens van jou. Probeer het gratis.',
  metadataBase: new URL(PRODUCTION_ORIGIN),
  openGraph: {
    title: 'The Tafel — Gratis boekingssysteem voor restaurants',
    description:
      'Gratis boekingssysteem voor Nederlandse restaurants. Geen commissie. Alle gastgegevens van jou.',
    url: PRODUCTION_ORIGIN,
    siteName: 'The Tafel',
    locale: 'nl_NL',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'The Tafel — You deserve better.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'The Tafel — Gratis boekingssysteem voor restaurants',
    description:
      'Gratis boekingssysteem voor Nederlandse restaurants. Geen commissie. Alle gastgegevens van jou.',
    images: ['/og-image.png'],
  },
  alternates: {
    canonical: PRODUCTION_ORIGIN,
    languages: {
      'nl': PRODUCTION_ORIGIN,
      'en': `${PRODUCTION_ORIGIN}/en`,
    },
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="nl" className={`${raleway.variable} ${jost.variable}`} data-scroll-behavior="smooth">
      <body>{children}</body>
      <PlausibleLoader />
    </html>
  )
}