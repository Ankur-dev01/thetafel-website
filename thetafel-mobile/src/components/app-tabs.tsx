import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { fontFamily } from '@/design-system';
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

const TAB_ICONS = {
  today: require('../../assets/tabs/today.png'),
  bookings: require('../../assets/tabs/bookings.png'),
  orders: require('../../assets/tabs/orders.png'),
  tables: require('../../assets/tabs/tables.png'),
  menu: require('../../assets/tabs/menu.png'),
  settings: require('../../assets/tabs/settings.png'),
};

export default function AppTabs() {
  const { t } = useT();
  const me = useMeStore((s) => s.data);
  // Respect server order (fallback to the canonical order if /me isn't ready yet).
  const activeKeys = visibleAppTabs(me);
  // Redesign (Dec 2026): the tab bar is part of the ink shell in both themes
  // (it frames the cream / charcoal sheet like the header does). Selected
  // tab = Tafel orange indicator with an ink icon and a cream label; other
  // tabs = warm grey (#a69c91 on #101010 = 7.4:1). Icons are the hand-drawn
  // kit glyphs rendered to template PNGs (assets/tabs), tinted natively.
  const { semantic } = useTheme();
  const bar = {
    background: semantic.shell.bg,
    indicator: semantic.accent.primary,
    icon: '#a69c91',
    selected: semantic.shell.fg,
    selectedIcon: semantic.accent.onAccent,
  };

  return (
    <NativeTabs
      backgroundColor={bar.background}
      indicatorColor={bar.indicator}
      iconColor={bar.icon}
      tintColor={bar.selected}
      labelStyle={{
        color: bar.icon,
        fontFamily: fontFamily.bodyMedium,
        fontSize: 12,
        selected: { color: bar.selected, fontFamily: fontFamily.bodySemibold },
      }}>
      {activeKeys.includes('today') ? (
        <NativeTabs.Trigger name="today">
          <NativeTabs.Trigger.Label>{t('today.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={TAB_ICONS.today} selectedColor={bar.selectedIcon} />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('bookings') ? (
        <NativeTabs.Trigger name="bookings">
          <NativeTabs.Trigger.Label>{t('bookings.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={TAB_ICONS.bookings} selectedColor={bar.selectedIcon} />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('orders') ? (
        <NativeTabs.Trigger name="orders">
          <NativeTabs.Trigger.Label>{t('orders.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={TAB_ICONS.orders} selectedColor={bar.selectedIcon} />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('tables') ? (
        <NativeTabs.Trigger name="tables">
          <NativeTabs.Trigger.Label>{t('tables.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={TAB_ICONS.tables} selectedColor={bar.selectedIcon} />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('menu') ? (
        <NativeTabs.Trigger name="menu">
          <NativeTabs.Trigger.Label>{t('menu.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={TAB_ICONS.menu} selectedColor={bar.selectedIcon} />
        </NativeTabs.Trigger>
      ) : null}

      {activeKeys.includes('settings') ? (
        <NativeTabs.Trigger name="settings">
          <NativeTabs.Trigger.Label>{t('settings.title')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={TAB_ICONS.settings} selectedColor={bar.selectedIcon} />
        </NativeTabs.Trigger>
      ) : null}
    </NativeTabs>
  );
}
