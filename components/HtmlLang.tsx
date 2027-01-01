'use client'

import { useEffect } from 'react'
import { useLocale } from 'next-intl'

/**
 * Keeps <html lang> in step with the page. The root layout sets it on a full page load, but it stays
 * mounted when someone switches NL/EN inside the site, so without this the page would keep the old
 * language for screen readers, browser translation and anything else that reads it.
 */
export default function HtmlLang() {
  const locale = useLocale()
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return null
}
