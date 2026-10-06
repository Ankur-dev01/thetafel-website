import { getTranslations } from 'next-intl/server'

/**
 * Shown on consumer ordering / booking surfaces while a platform-wide kill
 * switch is on (public.platform_flags — see docs/RUNBOOK_KILL_SWITCH.md).
 * Same quiet look as PausedBanner; for bookings it also shows the
 * restaurant's phone number when it has one.
 */
export async function PlatformPausedBanner({
  kind,
  phone,
}: {
  kind: 'ordering' | 'bookings'
  phone?: string | null
}) {
  const t = await getTranslations('consumer.platformPaused')
  const cleanPhone = phone?.trim() || null

  return (
    <div
      role="status"
      data-testid={`platform-paused-${kind}`}
      style={{
        maxWidth: 560,
        margin: '32px auto',
        padding: '32px 28px',
        backgroundColor: '#f7f2e9',
        borderRadius: 18,
        textAlign: 'center',
      }}
    >
      <p
        style={{
          margin: 0,
          fontFamily: 'var(--font-jost), Jost, sans-serif',
          fontSize: 15,
          fontWeight: 400,
          lineHeight: 1.6,
          color: '#3d2e18',
        }}
      >
        {t(kind)}
      </p>
      {kind === 'bookings' && cleanPhone && (
        <p style={{ margin: '14px 0 0', fontFamily: 'var(--font-jost), Jost, sans-serif', fontSize: 16, fontWeight: 500 }}>
          <a href={`tel:${cleanPhone.replace(/\s+/g, '')}`} style={{ color: '#3d2e18' }}>
            {t('callPrefix')} {cleanPhone}
          </a>
        </p>
      )}
    </div>
  )
}
