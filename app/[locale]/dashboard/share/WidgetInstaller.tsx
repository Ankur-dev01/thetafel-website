'use client'

// The website widget card on the Share page: the one line of code, whether
// it's installed (from the widget's own beacon), how to install it on common
// website builders, a live try-out, and two hand-offs (web designer, Tafel).

import { useState } from 'react'
import { useTranslations } from 'next-intl'

type Status =
  | { kind: 'never' }
  | { kind: 'active'; host: string; seenAt: string }
  | { kind: 'stale'; host: string; seenAt: string }

type Props = {
  snippet: string
  status: Status
  bookUrl: string | null
  takeawayUrl: string | null
  designerMailto: string
  installMailto: string
}

const GUIDES = ['wordpress', 'wix', 'squarespace', 'shopify', 'other'] as const

const jost = (weight: number) => ({ fontFamily: 'var(--font-jost), Jost, sans-serif', fontWeight: weight })

export default function WidgetInstaller({ snippet, status, bookUrl, takeawayUrl, designerMailto, installMailto }: Props) {
  const t = useTranslations('dashboard.share.widget')
  const [copied, setCopied] = useState(false)
  const [previewError, setPreviewError] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(snippet)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      const el = document.getElementById('widget-snippet-display') as HTMLTextAreaElement | null
      if (el) {
        el.select()
        try {
          document.execCommand('copy')
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        } catch {
          // Silent
        }
      }
    }
  }

  // Loads the real widget script on this page (without its corner button) and
  // opens it, so the restaurant sees exactly what guests will see.
  function handlePreview() {
    setPreviewError(false)
    const w = window as unknown as { Tafel?: { open: (target?: string) => void } }
    if (w.Tafel) {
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
    el.setAttribute('data-language', document.documentElement.lang === 'en' ? 'en' : 'nl')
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

  return (
    <div className="mt-4 space-y-5">
      {/* Installed? */}
      <div
        data-testid="widget-status"
        data-status={status.kind}
        className="flex items-start gap-3 rounded-lg px-4 py-3"
        style={{ backgroundColor: status.kind === 'active' ? '#eef6ea' : '#fbf4e6' }}
      >
        <span className="mt-[2px] shrink-0" aria-hidden="true">
          {status.kind === 'active' ? <CheckGlyph /> : <DotGlyph />}
        </span>
        <p className="text-[13px] leading-relaxed text-[#1e1508]" style={jost(400)}>
          {status.kind === 'active'
            ? t('statusActive', { host: status.host, seenAt: status.seenAt })
            : status.kind === 'stale'
              ? t('statusStale', { host: status.host, seenAt: status.seenAt })
              : t('statusNever')}
        </p>
      </div>

      {/* Step 1: the code */}
      <div>
        <label htmlFor="widget-snippet-display" className="block text-[13px] text-[#1e1508] mb-1" style={jost(600)}>
          {t('step1')}
        </label>
        <textarea
          id="widget-snippet-display"
          readOnly
          value={snippet}
          onFocus={(e) => e.currentTarget.select()}
          rows={2}
          className="w-full rounded-lg border border-[#e7ddc9] bg-white px-3 py-2 text-[12px] text-[#1e1508] resize-none"
          style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontWeight: 400 }}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopy}
            data-testid="widget-copy"
            className="tafel-tap cursor-pointer rounded-full bg-[#d4820a] px-4 py-2 text-[13px] text-white"
            style={jost(600)}
          >
            {copied ? t('copied') : t('copy')}
          </button>
          <button
            type="button"
            onClick={handlePreview}
            data-testid="widget-preview"
            className="tafel-tap cursor-pointer rounded-full border border-[#d4820a] px-4 py-2 text-[13px] text-[#a86205]"
            style={jost(600)}
          >
            {t('preview')}
          </button>
        </div>
        {previewError && (
          <p className="mt-2 text-[12px] text-red-700" style={jost(400)}>
            {t('previewError')}
          </p>
        )}
      </div>

      {/* Step 2: where to paste it */}
      <div>
        <p className="text-[13px] text-[#1e1508]" style={jost(600)}>
          {t('step2')}
        </p>
        <p className="mt-1 text-[13px] text-[#6f6353] leading-relaxed" style={jost(300)}>
          {t('step2Body')}
        </p>
        <div className="mt-3 divide-y divide-[#eee6d6] rounded-lg bg-[#fdfaf5]">
          {GUIDES.map((g) => (
            <details key={g} className="group px-4 py-3" data-testid={`widget-guide-${g}`}>
              <summary className="tafel-tap cursor-pointer list-none text-[13px] text-[#1e1508] flex items-center justify-between" style={jost(500)}>
                {t(`guides.${g}.title`)}
                <span className="text-[#a86205] transition-transform group-open:rotate-90" aria-hidden="true">
                  <ChevronGlyph />
                </span>
              </summary>
              <p className="mt-2 text-[13px] text-[#6f6353] leading-relaxed" style={jost(300)}>
                {t(`guides.${g}.body`)}
              </p>
            </details>
          ))}
        </div>
      </div>

      {/* Step 3: their own buttons */}
      <div>
        <p className="text-[13px] text-[#1e1508]" style={jost(600)}>
          {t('step3')}
        </p>
        <p className="mt-1 text-[13px] text-[#6f6353] leading-relaxed" style={jost(300)}>
          {t('step3Body')}
        </p>
        <ul className="mt-2 space-y-1 text-[12px] text-[#1e1508]" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
          {bookUrl && (
            <li>
              <span style={jost(500)}>{t('linkBook')}</span> {bookUrl}
            </li>
          )}
          {takeawayUrl && (
            <li>
              <span style={jost(500)}>{t('linkTakeaway')}</span> {takeawayUrl}
            </li>
          )}
        </ul>
        <p className="mt-2 text-[12px] text-[#6f6353] leading-relaxed" style={jost(300)}>
          {t('step3Hashes')}
        </p>
      </div>

      {/* Hand-offs */}
      <div className="flex flex-wrap gap-2 pt-1">
        <a
          href={designerMailto}
          data-testid="widget-mail-designer"
          className="rounded-full border border-[#e7ddc9] bg-white px-4 py-2 text-[13px] text-[#1e1508]"
          style={jost(500)}
        >
          {t('sendToDesigner')}
        </a>
        <a
          href={installMailto}
          data-testid="widget-mail-install"
          className="rounded-full border border-[#e7ddc9] bg-white px-4 py-2 text-[13px] text-[#1e1508]"
          style={jost(500)}
        >
          {t('installForMe')}
        </a>
      </div>
    </div>
  )
}

function CheckGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" focusable="false">
      <circle cx="9" cy="9" r="9" fill="#3f7d3a" />
      <path d="M5.2 9.3l2.4 2.4 5.2-5.4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function DotGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" focusable="false">
      <circle cx="9" cy="9" r="8" stroke="#d4820a" strokeWidth="2" />
      <circle cx="9" cy="9" r="3" fill="#d4820a" />
    </svg>
  )
}

function ChevronGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" focusable="false">
      <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
