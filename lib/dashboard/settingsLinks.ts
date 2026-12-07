import type { IconName } from '@/components/dashboard/kit/Icon'

/**
 * Every settings sub-page, in hub order. Used by the settings hub grid and
 * by the settings side navigation on wide screens. `key` maps to the
 * dashboard.settings.hub.links.<key> / <key>Desc translations.
 */
export type SettingsLink = {
  key: string
  path: string
  icon: IconName
}

export const SETTINGS_LINKS: SettingsLink[] = [
  { key: 'business', path: '/dashboard/settings/business', icon: 'door' },
  { key: 'hours', path: '/dashboard/settings/hours', icon: 'hours' },
  { key: 'floor', path: '/dashboard/settings/floor', icon: 'floor' },
  { key: 'booking', path: '/dashboard/settings/booking', icon: 'bookings' },
  { key: 'ordering', path: '/dashboard/settings/ordering', icon: 'orders' },
  { key: 'qr', path: '/dashboard/settings/qr', icon: 'qr' },
  { key: 'branding', path: '/dashboard/settings/branding', icon: 'brush' },
  { key: 'notifications', path: '/dashboard/settings/notifications', icon: 'bell' },
  { key: 'payments', path: '/dashboard/settings/payments', icon: 'card' },
  { key: 'account', path: '/dashboard/settings/account', icon: 'user' },
  { key: 'privacy', path: '/dashboard/settings/privacy', icon: 'shield' },
  { key: 'billing', path: '/dashboard/settings/billing', icon: 'invoice' },
  { key: 'staff', path: '/dashboard/settings/staff', icon: 'team' },
]
