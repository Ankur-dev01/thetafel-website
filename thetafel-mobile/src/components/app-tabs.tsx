import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { palette } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { visibleAppTabs } from '@/lib/appTabs';
import { useMeStore } from '@/state/meStore';

// Six-tab authenticated shell. Which tabs show is driven entirely by
// `me.tabs` (contract §4). While /me is still loading, we fall back to
// the full set — safer than hiding navigation surfaces that will appear a
// moment later. Kitchen mode (`me.kitchen_mode === true` ⇒ `me.tabs =
// ['orders', 'settings']`) is already covered by the same mechanism.
//
// Route names must match the folder names under `src/app/`.
//
// This is also the route guard: a tab that is not rendered here cannot be
// navigated to. Buttons that link into another tab must check
// `canOpenAppTab` / `useCanOpenAppTab` (same source, `visibleAppTabs`).

export default function AppTabs() {
  const { t } = useT();
  const me = useMeStore((s) => s.data);
  // Respect server order (fallback to the canonical order if /me isn't ready yet).
  const activeKeys = visibleAppTabs(me);
  // APP-4: the tab bar follows the theme (it was always cream). Dark: elevated dark surface, light-grey
  // icons/labels (#a5a5a5 on #1a1a1a = 7.1:1), brighter orange for the selected tab (#ff6e0d = 6.2:1).
  // Light: unchanged cream bar with the brand orange.
  const { isDark, semantic } = useTheme();
  const bar = isDark
    ? {
        background: semantic.bg.elevated,
        indicator: semantic.accent.primaryTint,
        icon: semantic.text.secondary,
        selected: semantic.text.accent,
      }
    : {
        background: palette.cream,
        indicator: palette.amberLight,
        icon: palette.stone,
        selected: palette.amber,
      };

  return (
    <NativeTabs
      backgroundColor={bar.background}
      indicatorColor={bar.indicator}
      iconColor={bar.icon}
      tintColor={bar.selected}
      labelStyle={{
        color: bar.icon,
        selected: { color: bar.selected },
      }}>
      {activeKeys.includes('today') ? (
        <NativeTabs.Trigger name="today">
          <NativeTabs.Trigger.Label>{t('today.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'sun.max', selected: 'sun.max.fill' }}
            md="today"
            selectedColor={bar.selected}
          />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('bookings') ? (
        <NativeTabs.Trigger name="bookings">
          <NativeTabs.Trigger.Label>{t('bookings.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'calendar', selected: 'calendar' }}
            md="event"
            selectedColor={bar.selected}
          />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('orders') ? (
        <NativeTabs.Trigger name="orders">
          <NativeTabs.Trigger.Label>{t('orders.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'tray.full', selected: 'tray.full.fill' }}
            md="inventory_2"
            selectedColor={bar.selected}
          />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('tables') ? (
        <NativeTabs.Trigger name="tables">
          <NativeTabs.Trigger.Label>{t('tables.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'rectangle.grid.2x2', selected: 'rectangle.grid.2x2.fill' }}
            md="table_restaurant"
            selectedColor={bar.selected}
          />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('menu') ? (
        <NativeTabs.Trigger name="menu">
          <NativeTabs.Trigger.Label>{t('menu.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'fork.knife', selected: 'fork.knife' }}
            md="restaurant_menu"
            selectedColor={bar.selected}
          />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('settings') ? (
        <NativeTabs.Trigger name="settings">
          <NativeTabs.Trigger.Label>{t('settings.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'gearshape', selected: 'gearshape.fill' }}
            md="settings"
            selectedColor={bar.selected}
          />
        </NativeTabs.Trigger>
      ) : null}
    </NativeTabs>
  );
}
