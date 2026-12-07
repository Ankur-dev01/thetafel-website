import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fontFamily, motion, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Icon, type IconName } from '@/components/kit/Icon';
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

// Toast (redesign): an ink capsule (both themes, it floats over everything)
// that drops in from the top with a spring. A coloured disc says what kind:
// sage tick = success, red alert = error, orange bell = info.
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const idRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t = useSharedValue(0);

  const show = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = ++idRef.current;
      setToast({ id, message, tone });
      t.set(withSpring(1, motion.spring.settle));
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        t.set(withTiming(0, { duration: motion.base }));
        setTimeout(() => setToast((cur) => (cur?.id === id ? null : cur)), motion.base);
      }, 3000);
    },
    [t],
  );

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, t.value * 1.4),
    transform: [{ translateY: (1 - t.value) * -28 }, { scale: 0.94 + t.value * 0.06 }],
  }));

  const ctx = useMemo<Ctx>(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={ctx}>
      {children}
      {toast ? (
        <SafeAreaView pointerEvents="none" edges={['top']} style={styles.wrap}>
          <ToastBody toast={toast} style={style} />
        </SafeAreaView>
      ) : null}
    </ToastContext.Provider>
  );
}

function ToastBody({ toast, style }: { toast: ToastPayload; style: object }) {
  const { semantic } = useTheme();
  const disc: { bg: string; fg: string; icon: IconName } =
    toast.tone === 'success'
      ? { bg: '#d5e6c1', fg: '#2e5a1e', icon: 'check' }
      : toast.tone === 'error'
        ? { bg: '#f9deda', fg: '#b3261e', icon: 'alert' }
        : { bg: semantic.accent.primary, fg: '#101010', icon: 'bell' };
  return (
    <Animated.View accessibilityRole="alert" style={[styles.toast, style]}>
      <View style={[styles.disc, { backgroundColor: disc.bg }]}>
        <Icon name={disc.icon} size={16} color={disc.fg} strokeWidth={2.2} />
      </View>
      <Text style={styles.text}>{toast.message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: 999,
    paddingLeft: 8,
    paddingRight: spacing.lg,
    paddingVertical: 8,
    maxWidth: 480,
    backgroundColor: '#101010',
    borderWidth: 1,
    borderColor: 'rgba(255,246,236,0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },
  disc: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  text: { flexShrink: 1, color: '#fff6ec', fontFamily: fontFamily.bodyMedium, fontSize: 15, lineHeight: 20 },
});
