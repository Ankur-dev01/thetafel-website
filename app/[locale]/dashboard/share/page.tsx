import { getTranslations } from 'next-intl/server'
import QRCode from 'qrcode'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import { Icon, Pill, type IconName } from '@/components/dashboard/kit'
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
      dark: '#101010',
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

  const buttonBuilder = (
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
  )

  const choices: { href: string; icon: IconName; title: string; body: string; tone: string }[] = [
    { href: '#share-widget', icon: 'share', title: t('choose.widgetTitle'), body: t('choose.widgetBody'), tone: 'bg-tf-orange text-ink' },
    { href: '#share-links', icon: 'qr', title: t('choose.linksTitle'), body: t('choose.linksBody'), tone: 'bg-ochre text-ink' },
    ...(offersBooking
      ? [{ href: '#share-iframe', icon: 'bookings' as IconName, title: t('choose.iframeTitle'), body: t('choose.iframeBody'), tone: 'bg-sage text-sage-ink' }]
      : []),
  ]

  return (
    <div className="max-w-[880px]">
      <SectionHeader title={t('title')} subtitle={t('subtitle')} />

      {/* Which one do I need? */}
      <section className="mt-5" aria-labelledby="share-choose-heading">
        <h2 id="share-choose-heading" className="tf-display text-[24px] text-ink md:text-[28px]">
          {t('choose.heading')}
        </h2>
        <div className={`mt-3 grid gap-3 ${choices.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          {choices.map((c, i) => (
            <a
              key={c.href}
              href={c.href}
              className={`tafel-tap group flex flex-col rounded-block p-5 transition-transform hover:-translate-y-0.5 ${c.tone}`}
            >
              <span className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-sheet" aria-hidden="true">
                  <Icon name={c.icon} size={20} />
                </span>
                {i === 0 && <Pill tone="ink" size="sm">{tw('recommended')}</Pill>}
              </span>
              <span className="tf-display mt-4 text-[24px] leading-none">{c.title}</span>
              <span className="mt-2 text-[14px] leading-snug opacity-80">{c.body}</span>
              <span className="mt-4 flex h-9 w-9 items-center justify-center rounded-full bg-ink/10 transition-colors group-hover:bg-ink group-hover:text-sheet" aria-hidden="true">
                <Icon name="chev" size={16} />
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Card 1 — Website widget (recommended) */}
      <section id="share-widget" className="mt-8 scroll-mt-6 rounded-block bg-paper p-5 md:p-7" data-testid="share-widget-card">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="tf-display text-[28px] text-ink md:text-[34px]">{tw('heading')}</h2>
          <Pill tone="progress" size="sm">{tw('recommended')}</Pill>
        </div>
        <p className="mt-1 max-w-[620px] text-[14px] leading-relaxed text-muted">{tw('description')}</p>
        <WidgetInstaller
          snippet={widgetSnippet}
          status={widgetStatus}
          designerMailto={designerMailto}
          installMailto={installMailto}
          buttonBuilder={buttonBuilder}
        />
      </section>

      {/* Card 2 — Links + QR codes, one per journey */}
      <section id="share-links" className="mt-4 scroll-mt-6 rounded-block bg-paper p-5 md:p-7">
        <h2 className="tf-display text-[28px] text-ink md:text-[34px]">{t('link.heading')}</h2>
        <p className="mt-1 max-w-[620px] text-[14px] leading-relaxed text-muted">{t('link.description')}</p>

        {(offersBooking || offersTakeaway) && (
          <div className={`mt-5 grid gap-4 ${offersBooking && offersTakeaway ? 'lg:grid-cols-2' : ''}`}>
            {offersBooking && (
              <div className="rounded-row bg-sheet p-4 md:p-5" data-testid="share-link-book">
                <LinkHeading icon="bookings" label={t('link.bookHeading')} />
                <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
                  <div
                    className="h-[132px] w-[132px] flex-none overflow-hidden rounded-[18px] bg-white p-2 [&>svg]:h-full [&>svg]:w-full"
                    data-qr-preview
                    dangerouslySetInnerHTML={{ __html: bookQrSvg }}
                  />
                  <div className="min-w-0 flex-1">
                    <ShareActions shareUrl={bookUrl} qrSvg={bookQrSvg} restaurantSlug={slug} labels={linkLabels} />
                  </div>
                </div>
              </div>
            )}

            {offersTakeaway && (
              <div className="rounded-row bg-sheet p-4 md:p-5" data-testid="share-link-takeaway">
                <LinkHeading icon="bag" label={t('link.takeawayHeading')} />
                <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
                  <div
                    className="h-[132px] w-[132px] flex-none overflow-hidden rounded-[18px] bg-white p-2 [&>svg]:h-full [&>svg]:w-full"
                    data-qr-preview="takeaway"
                    dangerouslySetInnerHTML={{ __html: takeawayQrSvg }}
                  />
                  <div className="min-w-0 flex-1">
                    <ShareActions
                      shareUrl={takeawayUrl}
                      qrSvg={takeawayQrSvg}
                      restaurantSlug={slug}
                      variant="takeaway"
                      labels={linkLabels}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {!offersBooking && !offersTakeaway && (
          <p className="mt-4 rounded-row bg-sheet px-4 py-3 text-[14px] text-muted">{t('link.noServices')}</p>
        )}
      </section>

      {/* Card 3 — booking calendar inside one page (iframe). Booking only. */}
      {offersBooking && (
        <section id="share-iframe" className="mt-4 scroll-mt-6 rounded-block bg-paper p-5 md:p-7">
          <h2 className="tf-display text-[28px] text-ink md:text-[34px]">{t('iframe.heading')}</h2>
          <p className="mt-1 max-w-[620px] text-[14px] leading-relaxed text-muted">{t('iframe.description')}</p>

          <IframeEmbedBuilder
            embedUrl={embedUrl}
            labels={{
              heightLabel: t('iframe.heightLabel'),
              heightHint: t('iframe.heightHint'),
              previewLabel: t('iframe.previewLabel'),
              snippetLabel: t('iframe.snippetLabel'),
              copy: t('iframe.copy'),
              copied: t('iframe.copied'),
              show: t('iframe.show'),
              hide: t('iframe.hide'),
            }}
          />
        </section>
      )}
    </div>
  )
}

function LinkHeading({ icon, label }: { icon: IconName; label: string }) {
  return (
    <h3 className="flex items-center gap-2.5 text-[16px] font-semibold text-ink">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-sheet" aria-hidden="true">
        <Icon name={icon} size={16} />
      </span>
      {label}
    </h3>
  )
}
