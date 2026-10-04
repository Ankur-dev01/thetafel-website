import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { palette } from '@/design-system';

// Six-tab authenticated shell (PRD §11 / Phase 4 spec).
// SF Symbols on iOS, Material glyphs on Android — no bitmap assets shipped.
// Route names must match the folder names under `src/app/`.
export default function AppTabs() {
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
      <NativeTabs.Trigger name="today">
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'sun.max', selected: 'sun.max.fill' }}
          md="today"
          selectedColor={palette.amber}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="bookings">
        <NativeTabs.Trigger.Label>Bookings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'calendar', selected: 'calendar' }}
          md="event"
          selectedColor={palette.amber}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="orders">
        <NativeTabs.Trigger.Label>Orders</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'tray.full', selected: 'tray.full.fill' }}
          md="inventory_2"
          selectedColor={palette.amber}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="tables">
        <NativeTabs.Trigger.Label>Tables</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'rectangle.grid.2x2', selected: 'rectangle.grid.2x2.fill' }}
          md="table_restaurant"
          selectedColor={palette.amber}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="menu">
        <NativeTabs.Trigger.Label>Menu</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'fork.knife', selected: 'fork.knife' }}
          md="restaurant_menu"
          selectedColor={palette.amber}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'gearshape', selected: 'gearshape.fill' }}
          md="settings"
          selectedColor={palette.amber}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
