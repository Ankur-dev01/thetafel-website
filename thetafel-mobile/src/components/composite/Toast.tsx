import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { motion, palette, radius, shadow, spacing } from '@/design-system';
import { Text } from '../primitives/Text';

export type ToastTone = 'success' | 'error' | 'info';

type ToastPayload = {
  id: number;
  message: string;
  tone: ToastTone;
};

type Ctx = {
  show: (message: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<Ctx>({ show: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const idRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t = useSharedValue(0);

  const show = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = ++idRef.current;
      setToast({ id, message, tone });
      // Reanimated 4: `.set()` accepts an animation (withTiming) and
      // avoids the `react-hooks/immutability` false positive triggered
      // by assigning to the shared value's `.value` property directly.
      t.set(withTiming(1, { duration: motion.base }));
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        t.set(withTiming(0, { duration: motion.base }));
        setTimeout(() => setToast((cur) => (cur?.id === id ? null : cur)), motion.base);
      }, 3000);
    },
    [t],
  );

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: t.value,
    transform: [{ translateY: (1 - t.value) * -12 }],
  }));

  const ctx = useMemo<Ctx>(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={ctx}>
      {children}
      {toast ? (
        <SafeAreaView pointerEvents="none" edges={['top']} style={styles.wrap}>
          <Animated.View
            accessibilityRole="alert"
            style={[styles.toast, toneStyle(toast.tone), style]}>
            <Text tone="inverse" style={styles.text}>
              {toast.message}
            </Text>
          </Animated.View>
        </SafeAreaView>
      ) : null}
    </ToastContext.Provider>
  );
}

function toneStyle(tone: ToastTone) {
  switch (tone) {
    case 'success':
      return { backgroundColor: palette.success };
    case 'error':
      return { backgroundColor: palette.danger };
    case 'info':
    default:
      return { backgroundColor: palette.earth };
  }
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  toast: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    maxWidth: 480,
    ...shadow.card,
  },
  text: {
    textAlign: 'center',
  },
});
