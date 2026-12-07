import { Archivo, IBM_Plex_Mono } from 'next/font/google'

/**
 * Dashboard-only typefaces (redesign, Dec 2026).
 *
 * Loaded here instead of the root layout so the marketing site never
 * downloads them. DashboardShell puts both `.variable` classes on its root,
 * which defines --font-archivo and --font-plex-mono for everything inside.
 *
 * - Archivo (variable, with the width axis) at ~62% width = the condensed
 *   uppercase display face for page titles, card titles and big numbers.
 * - IBM Plex Mono = times, prices, counts and order codes only.
 * Body text stays Jost (brand primary), loaded in app/layout.tsx.
 */
export const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
})

export const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-plex-mono',
  display: 'swap',
})

export const dashboardFontClasses = `${archivo.variable} ${plexMono.variable} tf-dash`
