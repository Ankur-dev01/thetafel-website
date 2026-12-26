// Floating tab bar (redesign, Dec 2026). A rounded ink pill that hovers
// above the bottom edge instead of a full-width bar: icons only, the active
// tab sits on an orange disc that slides between items with a spring, a
// press squeezes the icon, and a light haptic tick confirms the switch.
// The pill is sized to its items, so kitchen mode (two tabs) gets a small
// centred pill. It hides while the keyboard is open.
//
// Screens keep their last card clear of it through useBottomContentInset,
// which adds TAB_BAR_SPACE to the device's bottom inset.

import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/kit';
import { useTheme } from '@/hooks/use-theme';

export const TAB_BAR_HEIGHT = 64;
export const TAB_BAR_GAP = 12; // space between the pill and the bottom inset
/** Total height the pill takes above the device's bottom inset. */
export const TAB_BAR_SPACE = TAB_BAR_HEIGHT + TAB_BAR_GAP;

const ITEM = 54; // width of one tab slot
const DISC = 46; // active disc
const PAD = 5; // pill inner padding

export type TabMeta = { icon: IconName; label: string };

type Props = BottomTabBarProps & { tabs: Record<string, TabMeta> };

export function FloatingTabBar({ state, navigation, tabs }: Props) {
  const { semantic, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const keyboardOpen = useKeyboardOpen();

  const items = state.routes.filter((r) => tabs[r.name]);
  const focusedName = state.routes[state.index]?.name;
  const activeIdx = Math.max(0, items.findIndex((r) => r.name === focusedName));

  // Detail screens pushed inside a tab (an order, a booking, the item
  // editor) have their own bottom action bar, so the pill steps aside.
  const nested = state.routes[state.index]?.state as { index?: number } | undefined;
  const onDetail = (nested?.index ?? 0) > 0;

  if (keyboardOpen || onDetail || items.length === 0) return null;

  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(220)}
      exiting={reduced ? undefined : FadeOutDown.duration(160)}
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: insets.bottom + TAB_BAR_GAP }]}>
      <View
        accessibilityRole="tablist"
        style={[
          styles.pill,
          { backgroundColor: '#101010', width: items.length * ITEM + PAD * 2 },
          isDark && { borderWidth: 1, borderColor: semantic.shell.hairline },
        ]}>
        <ActiveDisc index={activeIdx} reduced={reduced} color={semantic.accent.primary} />
        {items.map((route) => {
          const meta = tabs[route.name];
          const focused = route.name === focusedName;
          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
              navigation.navigate(route.name, route.params);
            }
          };
          const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });
          return (
            <TabItem
              key={route.key}
              icon={meta.icon}
              label={meta.label}
              focused={focused}
              onPress={onPress}
              onLongPress={onLongPress}
            />
          );
        })}
      </View>
    </Animated.View>
  );
}

// The orange disc behind the active tab. Its own component so it mounts
// fresh, already on the active tab, every time the bar comes back from a
// detail screen. Before, the disc's position lived in the bar, which stays
// mounted while hidden; on return the disc could be drawn on the first slot
// (or wherever it last was) while another tab was active.
function ActiveDisc({ index, reduced, color }: { index: number; reduced: boolean; color: string }) {
  const x = useSharedValue(index * ITEM);
  useEffect(() => {
    x.set(
      reduced
        ? withTiming(index * ITEM, { duration: 0 })
        : withSpring(index * ITEM, { damping: 18, stiffness: 220, mass: 0.7 }),
    );
  }, [index, reduced, x]);
  const discStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.disc, { backgroundColor: color }, discStyle]}
    />
  );
}

function TabItem({
  icon,
  label,
  focused,
  onPress,
  onLongPress,
}: {
  icon: IconName;
  label: string;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        scale.set(withSpring(0.84, { damping: 15, stiffness: 400 }));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, { damping: 12, stiffness: 300 }));
      }}
      hitSlop={4}
      style={styles.item}>
      <Animated.View style={style}>
        <Icon name={icon} size={23} color={focused ? '#101010' : '#a69c91'} strokeWidth={focused ? 2.1 : 1.9} />
      </Animated.View>
    </Pressable>
  );
}

function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    paddingHorizontal: PAD,
    flexDirection: 'row',
    alignItems: 'center',
  },
  disc: {
    position: 'absolute',
    left: PAD + (ITEM - DISC) / 2,
    top: (TAB_BAR_HEIGHT - DISC) / 2,
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
  },
  item: {
    width: ITEM,
    height: TAB_BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
