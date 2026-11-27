import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { statusButtonStyle } from '@/components/site/StatusPage'

// LAUNCH-4 U2 — public confirmation after an owner deleted their restaurant account (they are signed
// out, so this lives outside the dashboard). States what is kept and why. Not indexed.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'accountDeleted' })
  return { title: `${t('title')} — The Tafel`, robots: { index: false, follow: false } }
}

export default async function AccountDeletedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'accountDeleted' })
  const body = { fontFamily: 'var(--font-jost), sans-serif', fontWeight: 400, fontSize: '16px', lineHeight: 1.65, color: '#6f6353' } as const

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
      <div style={{ maxWidth: '560px', width: '100%' }} data-testid="account-deleted">
        <h1
          style={{
            fontFamily: 'var(--font-raleway), sans-serif',
            fontWeight: 900,
            fontSize: 'clamp(30px, 6vw, 44px)',
            lineHeight: 1.08,
            letterSpacing: '-0.02em',
            margin: 0,
          }}
        >
          {t('title')}
        </h1>
        <p style={{ ...body, margin: '18px 0 0' }}>{t('body')}</p>

        <h2
          style={{
            fontFamily: 'var(--font-jost), sans-serif',
            fontWeight: 600,
            fontSize: '15px',
            color: '#1e1508',
            margin: '32px 0 0',
          }}
        >
          {t('keptTitle')}
        </h2>
        <p style={{ ...body, margin: '8px 0 0' }} data-testid="account-deleted-kept">
          {t('kept')}
        </p>
        <p style={{ ...body, margin: '16px 0 0' }}>{t('questions')}</p>

        <div style={{ marginTop: '32px' }}>
          <a href={locale === 'en' ? '/en' : '/'} style={statusButtonStyle}>
            {t('home')}
          </a>
        </div>
      </div>
    </main>
  )
}
