import { Tabs } from 'expo-router/js-tabs';

import { FloatingTabBar, type TabMeta } from '@/components/shell/FloatingTabBar';
import { useTheme } from '@/hooks/use-theme';
import { useSideGutter } from '@/hooks/useWideLayout';
import { useT } from '@/i18n';
import { FULL_TAB_ORDER, visibleAppTabs } from '@/lib/appTabs';
import { useMeStore } from '@/state/meStore';

// Authenticated shell. Which tabs show is driven entirely by `me.tabs`
// (contract §4). While /me is still loading, we fall back to the full set —
// safer than hiding navigation surfaces that will appear a moment later.
// Kitchen mode (`me.kitchen_mode === true` ⇒ `me.tabs = ['orders',
// 'settings']`) is covered by the same mechanism.
//
// Route names must match the folder names under `src/app/`.
//
// This is also the route guard: each tab sits in a `Tabs.Protected` whose
// guard is `visibleAppTabs`, so a tab the user may not open is removed from
// the navigator and cannot be navigated to. Buttons that link into another
// tab must check `canOpenAppTab` / `useCanOpenAppTab` (same source).
//
// Redesign (Dec 2026): JS tabs with a custom floating pill bar
// (components/shell/FloatingTabBar) instead of the full-width native bar.

export default function AppTabs() {
  const { t } = useT();
  const { semantic } = useTheme();
  const gutter = useSideGutter();
  const me = useMeStore((s) => s.data);
  const activeKeys = visibleAppTabs(me);

  const tabs: Record<string, TabMeta> = {
    today: { icon: 'today', label: t('today.title') },
    bookings: { icon: 'bookings', label: t('bookings.title') },
    orders: { icon: 'orders', label: t('orders.title') },
    tables: { icon: 'tabs', label: t('tables.title') },
    menu: { icon: 'menu', label: t('menu.title') },
    settings: { icon: 'settings', label: t('settings.title') },
  };

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} tabs={tabs} />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        // Tablets: every screen sits in one centred column on the ink shell.
        sceneStyle: {
          backgroundColor: gutter > 0 ? semantic.shell.bg : semantic.bg.default,
          paddingHorizontal: gutter,
        },
      }}>
      {FULL_TAB_ORDER.map((key) => (
        <Tabs.Protected key={key} guard={activeKeys.includes(key)}>
          <Tabs.Screen name={key} options={{ title: tabs[key].label }} />
        </Tabs.Protected>
      ))}
      {/* Routes that live beside the tabs but have no button. */}
      <Tabs.Screen name="index" options={{ href: null }} />
      <Tabs.Screen name="share" options={{ href: null }} />
    </Tabs>
  );
}
