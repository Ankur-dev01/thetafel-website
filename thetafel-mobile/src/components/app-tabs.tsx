import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { palette } from '@/design-system';
import { useT } from '@/i18n';
import { useMeStore } from '@/state/meStore';

// Six-tab authenticated shell. Which tabs show is driven entirely by
// `me.tabs` (contract §4). While /me is still loading, we fall back to
// the full set — safer than hiding navigation surfaces that will appear a
// moment later. Kitchen mode (`me.kitchen_mode === true` ⇒ `me.tabs =
// ['orders', 'settings']`) is already covered by the same mechanism.
//
// Route names must match the folder names under `src/app/`.

type TabKey = 'today' | 'bookings' | 'orders' | 'tables' | 'menu' | 'settings';

const FULL_ORDER: readonly TabKey[] = [
  'today',
  'bookings',
  'orders',
  'tables',
  'menu',
  'settings',
];

export default function AppTabs() {
  const { t } = useT();
  const meTabs = useMeStore((s) => s.data?.tabs);
  // Respect server order (fallback to the canonical order if /me isn't ready yet).
  const activeKeys = meTabs ?? FULL_ORDER;

  return (
    <NativeTabs
      backgroundColor={palette.cream}
      indicatorColor={palette.amberLight}
      iconColor={palette.stone}
      tintColor={palette.amber}
      labelStyle={{
        color: palette.stone,
        selected: { color: palette.amber },
      }}>
      {activeKeys.includes('today') ? (
        <NativeTabs.Trigger name="today">
          <NativeTabs.Trigger.Label>{t('today.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'sun.max', selected: 'sun.max.fill' }}
            md="today"
            selectedColor={palette.amber}
          />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('bookings') ? (
        <NativeTabs.Trigger name="bookings">
          <NativeTabs.Trigger.Label>{t('bookings.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'calendar', selected: 'calendar' }}
            md="event"
            selectedColor={palette.amber}
          />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('orders') ? (
        <NativeTabs.Trigger name="orders">
          <NativeTabs.Trigger.Label>{t('orders.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'tray.full', selected: 'tray.full.fill' }}
            md="inventory_2"
            selectedColor={palette.amber}
          />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('tables') ? (
        <NativeTabs.Trigger name="tables">
          <NativeTabs.Trigger.Label>{t('tables.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'rectangle.grid.2x2', selected: 'rectangle.grid.2x2.fill' }}
            md="table_restaurant"
            selectedColor={palette.amber}
          />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('menu') ? (
        <NativeTabs.Trigger name="menu">
          <NativeTabs.Trigger.Label>{t('menu.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'fork.knife', selected: 'fork.knife' }}
            md="restaurant_menu"
            selectedColor={palette.amber}
          />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('settings') ? (
        <NativeTabs.Trigger name="settings">
          <NativeTabs.Trigger.Label>{t('settings.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'gearshape', selected: 'gearshape.fill' }}
            md="settings"
            selectedColor={palette.amber}
          />
        </NativeTabs.Trigger>
      ) : null}
    </NativeTabs>
  );
}
