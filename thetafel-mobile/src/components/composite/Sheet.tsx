import { useEffect } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { motion, palette, radius, semantic, shadow, spacing } from '@/design-system';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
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

export function Sheet({
  visible,
  onDismiss,
  title,
  subtitle,
  children,
  size = 'half',
  dismissible = true,
}: Props) {
  const t = useSharedValue(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    t.value = withTiming(visible ? 1 : 0, { duration: reducedMotion ? 0 : motion.slow });
  }, [visible, t, reducedMotion]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: t.value,
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - t.value) * 40 }],
    opacity: t.value,
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={() => dismissible && onDismiss()}
      statusBarTranslucent>
      <View style={styles.wrap}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => dismissible && onDismiss()}
            accessibilityLabel="Close sheet"
          />
        </Animated.View>

        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            size === 'full' && styles.sheetFull,
            sheetStyle,
          ]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.safe}>
            <SafeAreaView edges={['bottom']}>
              <View style={styles.grabber} />
              {title ? (
                <View style={styles.header}>
                  <Text variant="h2">{title}</Text>
                  {subtitle ? (
                    <Text tone="secondary" style={{ marginTop: spacing.xs }}>
                      {subtitle}
                    </Text>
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
  wrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    backgroundColor: 'rgba(15,13,8,0.55)',
  },
  sheet: {
    backgroundColor: semantic.bg.elevated,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    ...shadow.sheet,
    maxHeight: '85%',
  },
  sheetFull: {
    height: '92%',
    maxHeight: '92%',
  },
  safe: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: palette.stoneLight,
    marginBottom: spacing.md,
  },
  header: {
    marginBottom: spacing.base,
  },
  body: {
    paddingBottom: spacing.lg,
  },
});
