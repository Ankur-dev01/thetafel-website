import { getTranslations } from 'next-intl/server'

/**
 * Takeaway is always paid online. Shown instead of the menu / pickup / checkout when the restaurant's
 * Mollie connection can't take payments (LAUNCH-4 U1). Same quiet look as PlatformPausedBanner.
 */
export async function OnlineOrderingUnavailable() {
  const t = await getTranslations('consumer.onlinePayments')
  return (
    <div
      role="status"
      data-testid="online-ordering-unavailable"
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
        {t('takeawayUnavailable')}
      </p>
    </div>
  )
}
