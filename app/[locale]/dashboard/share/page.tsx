import { getTranslations } from 'next-intl/server'
import QRCode from 'qrcode'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import ShareActions from './ShareActions'
import ButtonBuilder from './ButtonBuilder'
import IframeEmbedBuilder from './IframeEmbedBuilder'
import WidgetInstaller from './WidgetInstaller'

export const dynamic = 'force-dynamic'

type Params = { locale: string }

// Matches lib/consumer/notifications/format.ts's established base — always
// the bare production domain, no www., no env var (none exists for this).
const PUBLIC_ORIGIN = 'https://thetafel.nl'

const SUPPORT_EMAIL = 'hello@thetafel.nl'

/** "Installed" turns into "still there?" when the widget hasn't reported in for this long. */
const STALE_AFTER_MS = 14 * 24 * 60 * 60 * 1000

type WidgetStatus =
  | { kind: 'never' }
  | { kind: 'active' | 'stale'; host: string; seenAt: string }

function widgetStatusFor(lastSeenAt: string | null | undefined, host: string | null | undefined, locale: 'nl' | 'en'): WidgetStatus {
  const seenAtMs = lastSeenAt ? Date.parse(lastSeenAt) : NaN
  if (!Number.isFinite(seenAtMs) || !host) return { kind: 'never' }
  const seenAt = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Amsterdam',
  }).format(new Date(seenAtMs))
  return { kind: Date.now() - seenAtMs < STALE_AFTER_MS ? 'active' : 'stale', host, seenAt }
}

function mailto(to: string, subject: string, bodyLines: string[]): string {
  const body = bodyLines.join('\n')
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

// SVG QR, server-side. Margin 1 = tight border; width 240 is large enough for
// on-screen clarity and the PNG download is rasterised from it on the client.
function qrSvgFor(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: 'svg',
    margin: 1,
    width: 240,
    color: {
      dark: '#1e1508',
      light: '#ffffff',
    },
    errorCorrectionLevel: 'M',
  })
}

export default async function SharePage({
  params,
}: {
  params: Promise<Params>
}) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)
  const t = await getTranslations({ locale, namespace: 'dashboard.share' })

  const slug = context.restaurant.slug
  const localePrefix = locale === 'en' ? '/en' : ''
  // Columns newer than lib/database.types.ts (select('*') returns them).
  const row = context.restaurant as unknown as {
    service_reservations_enabled?: boolean | null
    service_takeaway_enabled?: boolean | null
    display_name?: string | null
    widget_last_seen_at?: string | null
    widget_last_seen_host?: string | null
  }
  const offersBooking = row.service_reservations_enabled === true
  const offersTakeaway = row.service_takeaway_enabled === true

  // Plain restaurant link (kept for the book-now button + iframe below), and
  // one link per journey for sharing and for the restaurant's own buttons.
  const shareUrl = `${PUBLIC_ORIGIN}/r/${slug}`
  const bookUrl = `${PUBLIC_ORIGIN}${localePrefix}/r/${slug}/book`
  const takeawayUrl = `${PUBLIC_ORIGIN}${localePrefix}/r/${slug}/order`

  // Locale-fixed embed URL. `locale === 'nl'` uses the bare origin (Dutch is
  // the default and has no path prefix); `locale === 'en'` adds the `/en`
  // prefix. Restaurant switches dashboard language and re-copies to get the
  // other locale's embed.
  const embedUrl = `${PUBLIC_ORIGIN}${localePrefix}/r/${slug}/book?embed=1`

  const widgetSnippet = `<script src="${PUBLIC_ORIGIN}/widget.js" data-restaurant="${slug}" async></script>`

  // Installed check: the widget reports in from the restaurant's website
  // (app/api/v1/public/[slug]/widget). Columns added in migration 042.
  const widgetStatus = widgetStatusFor(row.widget_last_seen_at, row.widget_last_seen_host, locale)

  const restaurantName = row.display_name ?? context.restaurant.name ?? slug
  const tw = await getTranslations({ locale, namespace: 'dashboard.share.widget' })
  const designerMailto = mailto('', tw('designerMailSubject', { restaurant: restaurantName }), [
    tw('designerMailIntro', { restaurant: restaurantName }),
    '',
    widgetSnippet,
    '',
    tw('designerMailSteps'),
    '',
    ...(offersBooking ? [`${tw('linkBook')} ${bookUrl}`] : []),
    ...(offersTakeaway ? [`${tw('linkTakeaway')} ${takeawayUrl}`] : []),
  ])
  const installMailto = mailto(SUPPORT_EMAIL, tw('installMailSubject', { restaurant: restaurantName }), [
    tw('installMailBody', { restaurant: restaurantName, slug }),
  ])

  const [bookQrSvg, takeawayQrSvg] = await Promise.all([
    offersBooking ? qrSvgFor(bookUrl) : Promise.resolve(''),
    offersTakeaway ? qrSvgFor(takeawayUrl) : Promise.resolve(''),
  ])

  const linkLabels = {
    copy: t('link.copy'),
    copied: t('link.copied'),
    downloadQr: t('qr.download'),
    downloading: t('qr.downloading'),
  }

  return (
    <div className="max-w-[760px]">
      <SectionHeader title={t('title')} subtitle={t('subtitle')} />

      {/* Card 1 — Website widget */}
      <section className="mt-6 bg-paper rounded-block p-5 md:p-6" data-testid="share-widget-card">
        <h2
          className="tf-display text-[28px] text-ink md:text-[32px]"
        >
          {tw('heading')}
        </h2>
        <p
          className="mt-1 text-[13px] text-muted leading-relaxed font-light"
        >
          {tw('description')}
        </p>
        <WidgetInstaller
          snippet={widgetSnippet}
          status={widgetStatus}
          bookUrl={offersBooking ? bookUrl : null}
          takeawayUrl={offersTakeaway ? takeawayUrl : null}
          designerMailto={designerMailto}
          installMailto={installMailto}
        />
      </section>

      {/* Card 2 — Links + QR codes, one per journey */}
      <section className="mt-4 bg-paper rounded-block p-5 md:p-6">
        <h2
          className="tf-display text-[28px] text-ink md:text-[32px]"
        >
          {t('link.heading')}
        </h2>
        <p
          className="mt-1 text-[13px] text-muted leading-relaxed font-light"
        >
          {t('link.description')}
        </p>

        {offersBooking && (
          <div className="mt-5" data-testid="share-link-book">
            <h3
              className="text-[13px] text-ink font-semibold"
            >
              {t('link.bookHeading')}
            </h3>
            <ShareActions shareUrl={bookUrl} qrSvg={bookQrSvg} restaurantSlug={slug} labels={linkLabels} />
            <div
              className="mt-4 inline-block rounded-row border border-hairline p-3 bg-paper"
              data-qr-preview
              dangerouslySetInnerHTML={{ __html: bookQrSvg }}
            />
          </div>
        )}

        {offersTakeaway && (
          <div className="mt-6" data-testid="share-link-takeaway">
            <h3
              className="text-[13px] text-ink font-semibold"
            >
              {t('link.takeawayHeading')}
            </h3>
            <ShareActions
              shareUrl={takeawayUrl}
              qrSvg={takeawayQrSvg}
              restaurantSlug={slug}
              variant="takeaway"
              labels={linkLabels}
            />
            <div
              className="mt-4 inline-block rounded-row border border-hairline p-3 bg-paper"
              data-qr-preview="takeaway"
              dangerouslySetInnerHTML={{ __html: takeawayQrSvg }}
            />
          </div>
        )}

        {!offersBooking && !offersTakeaway && (
          <p
            className="mt-4 text-[13px] text-muted font-normal"
          >
            {t('link.noServices')}
          </p>
        )}
      </section>

      <h2 className="tf-display mt-10 text-[30px] text-ink md:text-[36px]">
        {t('otherWays')}
      </h2>

      {/* Card 3 — Book-now HTML button */}
      <section className="mt-3 bg-paper rounded-block p-5 md:p-6">
        <h2
          className="tf-display text-[28px] text-ink md:text-[32px]"
        >
          {t('button.heading')}
        </h2>
        <p
          className="mt-1 text-[13px] text-muted leading-relaxed font-light"
        >
          {t('button.description')}
        </p>

        <ButtonBuilder
          shareUrl={shareUrl}
          defaultButtonText={t('button.defaultText')}
          labels={{
            textLabel: t('button.textLabel'),
            textPlaceholder: t('button.textPlaceholder'),
            colorLabel: t('button.colorLabel'),
            colorCustomLabel: t('button.colorCustomLabel'),
            previewLabel: t('button.previewLabel'),
            snippetLabel: t('button.snippetLabel'),
            copy: t('button.copy'),
            copied: t('button.copied'),
          }}
        />
      </section>

      {/* Card 4 — iframe embed */}
      <section className="mt-4 bg-paper rounded-block p-5 md:p-6">
        <h2
          className="tf-display text-[28px] text-ink md:text-[32px]"
        >
          {t('iframe.heading')}
        </h2>
        <p
          className="mt-1 text-[13px] text-muted leading-relaxed font-light"
        >
          {t('iframe.description')}
        </p>

        <IframeEmbedBuilder
          embedUrl={embedUrl}
          labels={{
            heightLabel: t('iframe.heightLabel'),
            previewLabel: t('iframe.previewLabel'),
            snippetLabel: t('iframe.snippetLabel'),
            copy: t('iframe.copy'),
            copied: t('iframe.copied'),
          }}
        />
      </section>
    </div>
  )
}
