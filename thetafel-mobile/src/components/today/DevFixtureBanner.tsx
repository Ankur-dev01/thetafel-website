import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';

// Renders a loud, unmissable strip when Today is showing the dev fixture.
// Never renders in production builds.
export function DevFixtureBanner() {
  if (!__DEV__) return null;
  return (
    <View style={styles.wrap}>
      <View style={styles.dot} />
      <Text variant="caption" tone="inverse" style={styles.text}>
        DEV FIXTURE · not production data · backend Bearer branch is not yet
        deployed
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: palette.danger,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: palette.cream,
  },
  text: {
    flex: 1,
    fontFamily: 'Jost_500Medium',
  },
});
