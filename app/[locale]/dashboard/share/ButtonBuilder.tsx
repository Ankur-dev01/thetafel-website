'use client'

import { useMemo, useState } from 'react'
import { inputClasses, labelClasses } from '@/components/dashboard/kit'
import CodeBox from './CodeBox'

type Labels = {
  textLabel: string
  textPlaceholder: string
  colorLabel: string
  colorCustomLabel: string
  previewLabel: string
  snippetLabel: string
  copy: string
  copied: string
}

type Props = {
  shareUrl: string
  defaultButtonText: string
  labels: Labels
}

// 5 preset swatches — Tafel orange default, then four common restaurant-brand
// starting points. Restaurants can go beyond via the native color input.
const PRESET_COLORS = [
  '#ff6e0d', // Tafel orange (default)
  '#c2410c', // warm red-orange
  '#065f46', // deep green
  '#1e40af', // blue
  '#1e1508', // earth dark
] as const

/**
 * Rough perceptual luminance — good enough for picking readable text on
 * a solid-color button. Threshold picked empirically: 0.55 flips the
 * text from white to dark at roughly the point where solid-color CTAs
 * start reading as "light".
 */
function getLuminance(hex: string): number {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return 0
  const r = parseInt(clean.slice(0, 2), 16) / 255
  const g = parseInt(clean.slice(2, 4), 16) / 255
  const b = parseInt(clean.slice(4, 6), 16) / 255
  return 0.299 * r + 0.587 * g + 0.114 * b
}

function pickTextColor(bg: string): string {
  return getLuminance(bg) > 0.55 ? '#1e1508' : '#ffffff'
}

/**
 * HTML-escape user-typed text before embedding it in the snippet string.
 * The restaurant is pasting the output into their own site, so this is
 * hygiene rather than a real XSS boundary — but a restaurant who types
 * `Reserveer >>` should get `Reserveer &gt;&gt;` in the snippet, not
 * broken markup.
 */
function htmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export default function ButtonBuilder({
  shareUrl,
  defaultButtonText,
  labels,
}: Props) {
  const [text, setText] = useState(defaultButtonText)
  const [bgColor, setBgColor] = useState<string>(PRESET_COLORS[0])

  const textColor = useMemo(() => pickTextColor(bgColor), [bgColor])

  const snippet = useMemo(() => {
    const safeText = htmlEscape(text.trim() || defaultButtonText)
    return `<a href="${shareUrl}" target="_blank" rel="noopener" style="display:inline-block;padding:12px 24px;background:${bgColor};color:${textColor};text-decoration:none;font-family:sans-serif;font-weight:600;border-radius:9999px;">${safeText}</a>`
  }, [shareUrl, text, bgColor, textColor, defaultButtonText])

  return (
    <div className="mt-4 space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        {/* Text input */}
        <div>
          <label htmlFor="button-text-input" className={labelClasses}>
            {labels.textLabel}
          </label>
          <input
            id="button-text-input"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={40}
            placeholder={labels.textPlaceholder}
            className={inputClasses(false, 'bg-paper')}
          />
        </div>

        {/* Color picker */}
        <fieldset>
          <legend className={labelClasses}>{labels.colorLabel}</legend>
          <div className="flex h-12 flex-wrap items-center gap-2">
            {PRESET_COLORS.map((color) => {
              const isActive = color.toLowerCase() === bgColor.toLowerCase()
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => setBgColor(color)}
                  aria-label={color}
                  aria-pressed={isActive}
                  className={[
                    'tafel-tap h-9 w-9 cursor-pointer rounded-full ring-offset-2 ring-offset-sheet transition-shadow',
                    isActive ? 'ring-2 ring-ink' : 'ring-1 ring-ink/10',
                  ].join(' ')}
                  style={{ background: color }}
                />
              )
            })}
            <label className="ml-1 inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-paper pl-1.5 pr-3 text-[13px] font-medium text-ink ring-1 ring-inset ring-hairline">
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="h-6 w-6 cursor-pointer rounded-full border-0 bg-transparent p-0"
                aria-label={labels.colorCustomLabel}
              />
              {labels.colorCustomLabel}
            </label>
          </div>
        </fieldset>
      </div>

      {/* Live preview */}
      <div>
        <div className={labelClasses}>{labels.previewLabel}</div>
        <div className="flex items-center justify-center rounded-row bg-paper p-6">
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener"
            style={{
              display: 'inline-block',
              padding: '12px 24px',
              background: bgColor,
              color: textColor,
              textDecoration: 'none',
              fontFamily: 'sans-serif',
              fontWeight: 600,
              borderRadius: '9999px',
            }}
          >
            {text.trim() || defaultButtonText}
          </a>
        </div>
      </div>

      <CodeBox
        id="button-snippet-display"
        code={snippet}
        rows={4}
        label={labels.snippetLabel}
        copyLabel={labels.copy}
        copiedLabel={labels.copied}
        copyTestId="share-button-copy"
      />
    </div>
  )
}
