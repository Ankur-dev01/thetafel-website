import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { GradientBackdrop, Logo } from '@/components/brand';
import { Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';

// Shown on cold-start while we restore the session from SecureStore.
export function SessionRestoreSplash() {
  return (
    <View style={styles.root}>
      <GradientBackdrop variant="heroCinematic" />
      <View style={styles.content}>
        <Logo tone="cream" size={40} />
        <View style={{ height: spacing.xl }} />
        <ActivityIndicator color={palette.amber} />
        <Text
          tone="inverse"
          variant="caption"
          style={{ marginTop: spacing.md, opacity: 0.75 }}>
          Restoring your session…
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.night,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
});
