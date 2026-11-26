import type { ReactNode } from 'react'

/**
 * Branded full-page message for the site-wide 404 and error pages (LAUNCH-2 U4).
 * Brand rules: cream background (no dark mode), Raleway 900 headline, Jost body, amber as the only
 * accent, no icon library or images — the plate is hand-written inline SVG. Fonts come from the root
 * layout's CSS variables. No hooks, so it renders from both Server and Client Components.
 */

const AMBER = '#d4820a'

export const statusButtonStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '44px',
  padding: '12px 24px',
  borderRadius: '999px',
  border: `1.5px solid ${AMBER}`,
  backgroundColor: AMBER,
  color: '#fdfaf5',
  fontFamily: 'var(--font-jost), sans-serif',
  fontWeight: 500,
  fontSize: '15px',
  letterSpacing: '0.01em',
  textDecoration: 'none',
  cursor: 'pointer',
} as const

export const statusSecondaryButtonStyle = {
  ...statusButtonStyle,
  backgroundColor: 'transparent',
  color: AMBER,
} as const

function EmptyPlate() {
  return (
    <svg
      width="96"
      height="64"
      viewBox="0 0 96 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', margin: '0 auto' }}
    >
      {/* fork */}
      <path d="M10 8v14M14 8v14M18 8v14M10 22c0 4 8 4 8 0M14 26v30" stroke={AMBER} strokeWidth="2.5" strokeLinecap="round" />
      {/* plate */}
      <circle cx="48" cy="32" r="22" stroke={AMBER} strokeWidth="2.5" />
      <circle cx="48" cy="32" r="14" stroke={AMBER} strokeWidth="1.5" opacity="0.45" />
      {/* knife */}
      <path d="M82 8c-4 6-4 14 0 18v30" stroke={AMBER} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function StatusPage({
  headline,
  body,
  children,
}: {
  headline: string
  body: string
  children: ReactNode
}) {
  return (
    <main
      style={{
        minHeight: '100vh',
        backgroundColor: '#fdfaf5',
        color: '#1e1508',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '64px 16px',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ maxWidth: '560px', width: '100%', textAlign: 'center' }}>
        <EmptyPlate />
        <h1
          style={{
            fontFamily: 'var(--font-raleway), sans-serif',
            fontWeight: 900,
            fontSize: 'clamp(32px, 7vw, 52px)',
            lineHeight: 1.05,
            letterSpacing: '-0.02em',
            margin: '28px 0 0',
          }}
        >
          {headline}
        </h1>
        <p
          style={{
            fontFamily: 'var(--font-jost), sans-serif',
            fontWeight: 400,
            fontSize: '17px',
            lineHeight: 1.6,
            color: '#6f6353',
            margin: '18px 0 0',
          }}
        >
          {body}
        </p>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            justifyContent: 'center',
            marginTop: '32px',
          }}
        >
          {children}
        </div>
      </div>
    </main>
  )
}
