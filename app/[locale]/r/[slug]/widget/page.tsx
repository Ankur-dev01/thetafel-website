// app/[locale]/r/[slug]/widget/page.tsx
//
// First screen of the website widget (public/widget.js): the guest picks
// "Reserveren" or "Afhalen". A restaurant that offers only one of the two
// skips this screen and goes straight into that journey. Rendered inside the
// widget's frame on the restaurant's own website (`?embed=1`), so the Tafel
// top bar and footer are hidden (HideInEmbed).

import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveRestaurantBySlug } from '@/lib/consumer/resolveRestaurant'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

const EMBED_QUERY = '?embed=1&via=widget'

export default async function WidgetChooserPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale, slug } = await params
  const restaurant = await resolveRestaurantBySlug(slug)
  if (!restaurant) notFound()

  const book = restaurant.service_reservations_enabled
  const takeaway = restaurant.service_takeaway_enabled
  const localePrefix = locale === 'en' ? '/en' : ''

  if (book && !takeaway) redirect(`${localePrefix}/r/${restaurant.slug}/book${EMBED_QUERY}`)
  if (takeaway && !book) redirect(`${localePrefix}/r/${restaurant.slug}/order${EMBED_QUERY}`)
  if (!book && !takeaway) notFound()

  const t = await getTranslations({ locale, namespace: 'embed.chooser' })
  const name = restaurant.display_name ?? restaurant.legal_name ?? restaurant.slug

  return (
    <div style={{ padding: '32px 20px 24px', display: 'flex', flexDirection: 'column', gap: 24, flex: '1 1 auto' }}>
      <header>
        <p style={overlineStyle}>{name}</p>
        <h1 style={titleStyle}>{t('title')}</h1>
      </header>

      <nav aria-label={t('title')} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Link href={`/r/${restaurant.slug}/book${EMBED_QUERY}`} className="tafel-tap" style={cardStyle} data-testid="widget-choose-book">
          <span style={iconWrapStyle}>
            <CalendarGlyph />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={cardTitleStyle}>{t('bookTitle')}</span>
            <span style={cardBodyStyle}>{t('bookBody')}</span>
          </span>
        </Link>
        <Link href={`/r/${restaurant.slug}/order${EMBED_QUERY}`} className="tafel-tap" style={cardStyle} data-testid="widget-choose-takeaway">
          <span style={iconWrapStyle}>
            <BagGlyph />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={cardTitleStyle}>{t('takeawayTitle')}</span>
            <span style={cardBodyStyle}>{t('takeawayBody')}</span>
          </span>
        </Link>
      </nav>

      <p style={footStyle}>{t('poweredBy')}</p>
    </div>
  )
}

function CalendarGlyph() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function BagGlyph() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9 10.5V7a3 3 0 0 1 6 0v3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

const overlineStyle = {
  fontFamily: 'var(--font-jost), Jost, sans-serif',
  fontWeight: 600,
  fontSize: 12,
  letterSpacing: '0.14em',
  textTransform: 'uppercase' as const,
  color: '#a86205',
  margin: 0,
}

const titleStyle = {
  fontFamily: 'var(--font-raleway), Raleway, sans-serif',
  fontWeight: 900,
  fontSize: 28,
  lineHeight: 1.15,
  color: '#0f0d08',
  margin: '8px 0 0',
}

const cardStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 16,
  padding: '18px 18px',
  backgroundColor: '#ffffff',
  borderRadius: 14,
  boxShadow: '0 1px 2px rgba(15, 13, 8, 0.06), 0 4px 16px rgba(15, 13, 8, 0.05)',
  textDecoration: 'none',
  color: '#0f0d08',
}

const iconWrapStyle = {
  flex: '0 0 auto',
  width: 48,
  height: 48,
  borderRadius: 12,
  backgroundColor: '#fef3e2',
  color: '#d4820a',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
}

const cardTitleStyle = {
  fontFamily: 'var(--font-jost), Jost, sans-serif',
  fontWeight: 600,
  fontSize: 17,
}

const cardBodyStyle = {
  fontFamily: 'var(--font-jost), Jost, sans-serif',
  fontWeight: 400,
  fontSize: 14,
  color: 'rgba(15, 13, 8, 0.65)',
}

const footStyle = {
  fontFamily: 'var(--font-jost), Jost, sans-serif',
  fontWeight: 400,
  fontSize: 12,
  color: 'rgba(15, 13, 8, 0.45)',
  textAlign: 'center' as const,
  marginTop: 'auto',
}
