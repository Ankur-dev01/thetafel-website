import type { DashboardIconKey } from '@/lib/dashboard/nav'
import Icon, { type IconName } from '@/components/dashboard/kit/Icon'

/**
 * Maps nav icon keys to the hand-drawn Tafel dashboard icon set (redesign).
 */

const ICONS: Record<DashboardIconKey, IconName> = {
  today: 'today',
  bookings: 'bookings',
  orders: 'orders',
  tabs: 'tabs',
  guests: 'guests',
  menu: 'menu',
  analytics: 'insights',
  share: 'share',
  settings: 'settings',
  more: 'more',
}

export function NavIcon({
  icon,
  size = 20,
  className,
}: {
  icon: DashboardIconKey
  size?: number
  className?: string
}) {
  return <Icon name={ICONS[icon]} size={size} className={className} />
}
