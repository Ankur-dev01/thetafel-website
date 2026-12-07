'use client'

import { Button } from '@/components/dashboard/kit'
import { useCopy } from './useCopy'

type Props = {
  id: string
  code: string
  rows?: number
  label?: string
  copyLabel: string
  copiedLabel: string
  copyTestId: string
  /** Extra buttons shown next to Copy. */
  children?: React.ReactNode
}

/** Read-only code block on ink with a Copy button, used for every snippet on the page. */
export default function CodeBox({ id, code, rows = 2, label, copyLabel, copiedLabel, copyTestId, children }: Props) {
  const { copied, copy } = useCopy(code, id)
  return (
    <div>
      {label && (
        <label htmlFor={id} className="mb-2 block text-[13px] font-semibold text-ink">
          {label}
        </label>
      )}
      <textarea
        id={id}
        readOnly
        value={code}
        rows={rows}
        spellCheck={false}
        onFocus={(e) => e.currentTarget.select()}
        className="tf-num block w-full resize-none rounded-row bg-ink px-5 py-4 text-[12.5px] leading-relaxed text-sheet outline-none ring-tf-orange focus-visible:ring-2"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="accent" size="sm" icon={copied ? 'check' : 'copy'} onClick={copy} data-testid={copyTestId}>
          {copied ? copiedLabel : copyLabel}
        </Button>
        {children}
      </div>
    </div>
  )
}
