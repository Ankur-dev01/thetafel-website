'use client'

// The website widget card on the Share page: whether it's installed (from the
// widget's own beacon), the one line of code, how to paste it on common
// website builders, how the restaurant's own buttons tie in, and two
// hand-offs (web designer, Tafel).

import { useId, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Button, Icon, buttonClasses } from '@/components/dashboard/kit'
import CodeBox from './CodeBox'

type Status =
  | { kind: 'never' }
  | { kind: 'active'; host: string; seenAt: string }
  | { kind: 'stale'; host: string; seenAt: string }

type Props = {
  snippet: string
  status: Status
  designerMailto: string
  installMailto: string
  /** The "No button yet? Make one" builder, rendered by the page. */
  buttonBuilder: React.ReactNode
}

const GUIDES = ['wordpress', 'wix', 'squarespace', 'shopify', 'other'] as const
type Guide = (typeof GUIDES)[number]

export default function WidgetInstaller({ snippet, status, designerMailto, installMailto, buttonBuilder }: Props) {
  const t = useTranslations('dashboard.share.widget')
  const language = useLocale() === 'en' ? 'en' : 'nl'
  const [previewError, setPreviewError] = useState(false)
  const [openGuide, setOpenGuide] = useState<Guide | null>(null)
  const [builderOpen, setBuilderOpen] = useState(false)
  const baseId = useId()

  // Loads the real widget script on this page (without its corner button) and
  // opens it, so the restaurant sees exactly what guests will see, in the dashboard's language.
  function handlePreview() {
    setPreviewError(false)
    const w = window as unknown as { Tafel?: { open: (target?: string) => void; setLanguage?: (language: 'nl' | 'en') => void } }
    if (w.Tafel) {
      // Loaded earlier, maybe before the dashboard was switched to another language.
      w.Tafel.setLanguage?.(language)
      w.Tafel.open()
      return
    }
    const match = /data-restaurant="([^"]+)"/.exec(snippet)
    if (!match) return
    const el = document.createElement('script')
    el.src = '/widget.js'
    el.async = true
    el.setAttribute('data-restaurant', match[1])
    el.setAttribute('data-button', 'false')
    el.setAttribute('data-language', language)
    el.onload = () => {
      // The script refuses to start (and sets no window.Tafel) on a bad setup:
      // say so instead of doing nothing.
      if (!w.Tafel) {
        setPreviewError(true)
        return
      }
      // Wait a moment for the services call, so the right first screen opens.
      setTimeout(() => w.Tafel?.open(), 400)
    }
    el.onerror = () => setPreviewError(true)
    document.body.appendChild(el)
  }

  const statusText =
    status.kind === 'active'
      ? t('statusActive', { host: status.host, seenAt: status.seenAt })
      : status.kind === 'stale'
        ? t('statusStale', { host: status.host, seenAt: status.seenAt })
        : t('statusNever')

  return (
    <div className="mt-5 space-y-6">
      {/* Installed? */}
      <div
        data-testid="widget-status"
        data-status={status.kind}
        className={[
          'flex items-start gap-3 rounded-row px-4 py-3.5',
          status.kind === 'active' ? 'bg-sage text-sage-ink' : status.kind === 'stale' ? 'bg-ochre text-ink' : 'bg-sheet text-ink',
        ].join(' ')}
      >
        <span
          className={[
            'mt-px flex h-6 w-6 flex-none items-center justify-center rounded-full',
            status.kind === 'active' ? 'bg-sage-ink text-sage' : 'bg-ink text-sheet',
          ].join(' ')}
          aria-hidden="true"
        >
          <Icon name={status.kind === 'active' ? 'check' : status.kind === 'stale' ? 'alert' : 'clock'} size={14} />
        </span>
        <p className="text-[14px] leading-relaxed">{statusText}</p>
      </div>

      {/* Step 1: the code */}
      <Step n={1} title={t('step1')}>
        <CodeBox
          id="widget-snippet-display"
          code={snippet}
          copyLabel={t('copy')}
          copiedLabel={t('copied')}
          copyTestId="widget-copy"
        >
          <Button variant="outline" size="sm" icon="eye" onClick={handlePreview} data-testid="widget-preview">
            {t('preview')}
          </Button>
        </CodeBox>
        {previewError && (
          <p role="alert" className="mt-3 rounded-field bg-danger-bg px-4 py-2.5 text-[13px] text-danger">
            {t('previewError')}
          </p>
        )}
      </Step>

      {/* Step 2: where to paste it */}
      <Step n={2} title={t('step2')}>
        <p className="text-[14px] leading-relaxed text-muted">{t('step2Body')}</p>
        <ul className="mt-3 overflow-hidden rounded-row bg-sheet">
          {GUIDES.map((g, i) => {
            const open = openGuide === g
            const panelId = `${baseId}-guide-${g}`
            return (
              <li key={g} className={i > 0 ? 'border-t border-hairline' : ''} data-testid={`widget-guide-${g}`} data-open={open}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenGuide(open ? null : g)}
                  className="tafel-tap flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left text-[15px] font-medium text-ink transition-colors hover:bg-paper/60"
                >
                  {t(`guides.${g}.title`)}
                  <span
                    className={[
                      'flex h-8 w-8 flex-none items-center justify-center rounded-full transition-[transform,background-color] duration-200',
                      open ? 'rotate-180 bg-ink text-sheet' : 'bg-paper text-ink',
                    ].join(' ')}
                    aria-hidden="true"
                  >
                    <Icon name="chev" size={16} />
                  </span>
                </button>
                {open && (
                  <p id={panelId} className="tf-fade-in px-4 pb-4 text-[14px] leading-relaxed text-muted">
                    {t(`guides.${g}.body`)}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      </Step>

      {/* Step 3: their own buttons */}
      <Step n={3} title={t('step3')}>
        <p className="text-[14px] leading-relaxed text-muted">{t('step3Body')}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">{t('step3Hashes')}</p>

        <div className="mt-4 rounded-row bg-sheet">
          <button
            type="button"
            aria-expanded={builderOpen}
            aria-controls={`${baseId}-builder`}
            onClick={() => setBuilderOpen((v) => !v)}
            data-testid="widget-button-builder-toggle"
            className="tafel-tap flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left text-[15px] font-semibold text-ink"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-tf-orange text-ink" aria-hidden="true">
                <Icon name="plus" size={16} />
              </span>
              {t('makeButton')}
            </span>
            <span
              className={[
                'flex h-8 w-8 flex-none items-center justify-center rounded-full transition-[transform,background-color] duration-200',
                builderOpen ? 'rotate-180 bg-ink text-sheet' : 'bg-paper text-ink',
              ].join(' ')}
              aria-hidden="true"
            >
              <Icon name="chev" size={16} />
            </span>
          </button>
          {builderOpen && (
            <div id={`${baseId}-builder`} className="tf-fade-in px-4 pb-5">
              <p className="text-[14px] leading-relaxed text-muted">{t('makeButtonBody')}</p>
              {buttonBuilder}
            </div>
          )}
        </div>
      </Step>

      {/* Hand-offs */}
      <div className="rounded-row bg-sheet p-4">
        <p className="text-[14px] font-semibold text-ink">{t('handoffTitle')}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={designerMailto} data-testid="widget-mail-designer" className={buttonClasses({ variant: 'outline', size: 'sm' })}>
            <Icon name="mail" size={16} />
            {t('sendToDesigner')}
          </a>
          <a href={installMailto} data-testid="widget-mail-install" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
            <Icon name="settings" size={16} />
            {t('installForMe')}
          </a>
        </div>
      </div>
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 md:gap-4">
      <span
        className="tf-num mt-0.5 flex h-8 w-8 flex-none items-center justify-center rounded-full bg-ink text-[13px] font-medium text-sheet"
        aria-hidden="true"
      >
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="mb-3 pt-1 text-[16px] font-semibold text-ink">
          <span className="sr-only">{n}. </span>
          {title}
        </h3>
        {children}
      </div>
    </div>
  )
}
