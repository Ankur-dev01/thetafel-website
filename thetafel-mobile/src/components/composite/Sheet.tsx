import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { motion, radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { BLOCK_MAX_WIDTH } from '@/hooks/useWideLayout';
import { useT } from '@/i18n';
import { IconButton } from '../primitives/IconButton';
import { Text } from '../primitives/Text';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  size?: 'half' | 'full';
  dismissible?: boolean;
};

// Bottom sheet (redesign): a cream sheet (charcoal in dark mode) with the big
// rounded top of the web sheets. It springs up from below over a dimmed
// backdrop and slides back down before the modal unmounts.
export function Sheet({ visible, onDismiss, title, subtitle, children, size = 'half', dismissible = true }: Props) {
  const { semantic } = useTheme();
  const { t } = useT();
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const [mounted, setMounted] = useState(visible);
  // Mount as soon as it opens (state derived during render, not in an effect);
  // unmounting waits for the slide-out animation below.
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      progress.value = reduced ? withTiming(1, { duration: 0 }) : withSpring(1, motion.spring.settle);
    } else if (mounted) {
      progress.value = withTiming(0, { duration: reduced ? 0 : 220, easing: Easing.in(Easing.cubic) }, (done) => {
        if (done) runOnJS(setMounted)(false);
      });
    }
  }, [visible, mounted, progress, reduced]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, progress.value) }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * 520 }] }));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={() => dismissible && onDismiss()} statusBarTranslucent>
      <View style={styles.wrap}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: semantic.overlay }, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => dismissible && onDismiss()} accessibilityLabel={t('a11y_labels.closeSheet')} />
        </Animated.View>

        <Animated.View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: semantic.bg.default }, size === 'full' && styles.sheetFull, sheetStyle]}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.safe}>
            <SafeAreaView edges={['bottom']}>
              <View style={[styles.grabber, { backgroundColor: semantic.border.strong }]} />
              {title ? (
                <View style={styles.header}>
                  <View style={{ flex: 1 }}>
                    <Text variant="h1">{title}</Text>
                    {subtitle ? (
                      <Text tone="secondary" style={{ marginTop: spacing.sm }}>
                        {subtitle}
                      </Text>
                    ) : null}
                  </View>
                  {dismissible ? (
                    <IconButton icon="close" variant="filled" size={44} accessibilityLabel={t('common.close')} onPress={onDismiss} />
                  ) : null}
                </View>
              ) : null}
              <View style={styles.body}>{children}</View>
            </SafeAreaView>
          </KeyboardAvoidingView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    // Tablets: a centred sheet instead of an edge-to-edge one.
    width: '100%',
    maxWidth: BLOCK_MAX_WIDTH,
    alignSelf: 'center',
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    maxHeight: '88%',
  },
  sheetFull: { height: '92%', maxHeight: '92%' },
  safe: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, marginBottom: spacing.base },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.lg },
  body: { paddingBottom: spacing.lg },
});
