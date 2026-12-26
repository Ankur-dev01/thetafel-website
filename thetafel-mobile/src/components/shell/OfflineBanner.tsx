// Global offline banner (PRD §28). Mounted once at the app root
// (src/app/_layout.tsx), above the tab navigator, so it's visible from any
// screen without each screen wiring its own connectivity check.
//
// It floats at the bottom, just above the tab bar. At the top it covered
// the restaurant name and the screen title; the header's status chip now
// also reads "Offline".
//
// Connectivity-awareness only — no cache, no queued mutations, no retry.
// Existing per-request error handling (TafelApiError, dev fixtures) is
// unchanged; a request that fails while offline still surfaces its own
// ErrorState exactly as it did before this banner existed.

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, motion, spacing } from '@/design-system';
import { Icon } from '@/components/kit/Icon';
import { TAB_BAR_SPACE } from './FloatingTabBar';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useIsOffline } from '@/hooks/useNetworkStatus';
import { useT } from '@/i18n';
import { Text } from '../primitives/Text';

export function OfflineBanner() {
  const offline = useIsOffline();
  const reducedMotion = useReducedMotion();
  const { t: tr } = useT();
  const insets = useSafeAreaInsets();
  // Keep the banner mounted through its hide animation instead of
  // unmounting the instant connectivity returns, so the transition is a
  // visible collapse rather than a jump cut.
  const [mounted, setMounted] = useState(offline);
  const t = useSharedValue(offline ? 1 : 0);

  // Drives the mount/unmount animation off the offline edge. `.set()`
  // avoids a `react-hooks/immutability` false positive on reanimated's
  // shared-value `.value` setter.
  useEffect(() => {
    const duration = reducedMotion ? 0 : motion.base;
    if (offline) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMounted(true);
      t.set(withTiming(1, { duration }));
    } else {
      t.set(withTiming(0, { duration }));
      const timeout = setTimeout(() => setMounted(false), duration);
      return () => clearTimeout(timeout);
    }
  }, [offline, reducedMotion, t]);

  const style = useAnimatedStyle(() => ({
    opacity: t.value,
    transform: [{ translateY: (1 - t.value) * 12 }],
  }));

  if (!mounted) return null;

  return (
    <Animated.View
      style={[styles.wrap, { bottom: insets.bottom + TAB_BAR_SPACE + spacing.sm }, style]}
      pointerEvents="none">
      <View>
        <View
          style={styles.banner}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          accessibilityLabel={tr('shell.offline.title')}>
          <Icon name="wifiOff" size={16} color="#101010" strokeWidth={2.1} />
          <Text style={styles.label}>{tr('shell.offline.title')}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 999,
  },
  // Redesign: an ochre "needs attention" capsule floating above the tab bar.
  banner: {
    alignSelf: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: '#f9db50',
    paddingVertical: 9,
    paddingHorizontal: spacing.base,
    borderRadius: 999,
    alignItems: 'center',
  },
  label: {
    color: '#101010',
    fontFamily: fontFamily.bodyMedium,
    fontSize: 13,
    textAlign: 'center',
  },
});
