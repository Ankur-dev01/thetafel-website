'use client'

import { useMemo, useState } from 'react'
import { Icon, inputClasses, labelClasses, hintClasses } from '@/components/dashboard/kit'
import CodeBox from './CodeBox'

type Labels = {
  heightLabel: string
  heightHint: string
  previewLabel: string
  snippetLabel: string
  copy: string
  copied: string
  show: string
  hide: string
}

type Props = {
  embedUrl: string
  labels: Labels
}

const MIN_HEIGHT = 400
const MAX_HEIGHT = 1200
const DEFAULT_HEIGHT = 720

/**
 * The booking-calendar iframe. Closed by default: the preview loads the whole
 * booking page, so it only mounts when the restaurant asks for it.
 */
export default function IframeEmbedBuilder({ embedUrl, labels }: Props) {
  const [open, setOpen] = useState(false)
  const [height, setHeight] = useState<number>(DEFAULT_HEIGHT)

  const clampedHeight = useMemo(() => {
    if (Number.isNaN(height)) return DEFAULT_HEIGHT
    return Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, Math.round(height)))
  }, [height])

  const snippet = useMemo(
    () =>
      `<iframe src="${embedUrl}" width="100%" height="${clampedHeight}" frameborder="0" style="border:0;max-width:100%;" title="Book a table"></iframe>`,
    [embedUrl, clampedHeight],
  )

  return (
    <div className="mt-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="iframe-embed-body"
        onClick={() => setOpen((v) => !v)}
        data-testid="share-iframe-toggle"
        className="tafel-tap inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-sheet px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-hairline"
      >
        {open ? labels.hide : labels.show}
        <span className={['transition-transform duration-200', open ? 'rotate-180' : ''].join(' ')} aria-hidden="true">
          <Icon name="chev" size={16} />
        </span>
      </button>

      {open && (
        <div id="iframe-embed-body" className="tf-fade-in mt-5 space-y-5">
          <div>
            <label htmlFor="iframe-height-input" className={labelClasses}>
              {labels.heightLabel}
            </label>
            <div className="flex items-center gap-2">
              <div className="w-32">
                <input
                  id="iframe-height-input"
                  type="number"
                  inputMode="numeric"
                  min={MIN_HEIGHT}
                  max={MAX_HEIGHT}
                  step={20}
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value))}
                  onBlur={() => setHeight(clampedHeight)}
                  className={inputClasses(false, 'tf-num bg-paper')}
                />
              </div>
              <span className="tf-num text-[13px] text-muted">px</span>
            </div>
            <p className={hintClasses}>{labels.heightHint}</p>
          </div>

          <CodeBox
            id="iframe-snippet-display"
            code={snippet}
            rows={3}
            label={labels.snippetLabel}
            copyLabel={labels.copy}
            copiedLabel={labels.copied}
            copyTestId="share-iframe-copy"
          />

          <div>
            <div className={labelClasses}>{labels.previewLabel}</div>
            <div className="overflow-hidden rounded-row bg-paper ring-1 ring-inset ring-hairline">
              <iframe
                src={embedUrl}
                width="100%"
                height={clampedHeight}
                frameBorder={0}
                loading="lazy"
                style={{ border: 0, maxWidth: '100%', display: 'block' }}
                title="Book a table preview"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
