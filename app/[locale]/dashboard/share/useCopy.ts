'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Copy text to the clipboard and show "Copied" for two seconds. Falls back to
 * selecting the field with `fallbackId` and execCommand('copy') where the
 * Clipboard API is blocked (older browsers, non-secure contexts).
 */
export function useCopy(text: string, fallbackId: string) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const flash = useCallback(() => {
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 2000)
  }, [])

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text)
      flash()
    } catch {
      const el = document.getElementById(fallbackId) as HTMLInputElement | HTMLTextAreaElement | null
      if (!el) return
      el.select()
      try {
        if (document.execCommand('copy')) flash()
      } catch {
        // Nothing more to do: the text is selected for a manual copy.
      }
    }
  }, [text, fallbackId, flash])

  return { copied, copy }
}
