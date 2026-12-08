import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Logo } from '@/components/brand';
import { Text } from '@/components/primitives';
import { fontFamily, spacing } from '@/design-system';
import { useT } from '@/i18n';

// Shown on cold-start while we restore the session from SecureStore.
// Always the ink shell, so it matches the native splash in both themes.
export function SessionRestoreSplash() {
  const { t } = useT();
  return (
    <View style={styles.root}>
      <Animated.View entering={FadeIn.duration(300)} style={styles.content}>
        <Logo tone="cream" size={40} />
        <View style={{ height: spacing.xl }} />
        <ActivityIndicator color="#ff6e0d" />
        <Text style={styles.label}>{t('auth.restoring')}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#101010',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  label: {
    marginTop: spacing.md,
    fontFamily: fontFamily.mono,
    fontSize: 12,
    letterSpacing: 0.4,
    color: 'rgba(255,246,236,0.66)',
  },
});
