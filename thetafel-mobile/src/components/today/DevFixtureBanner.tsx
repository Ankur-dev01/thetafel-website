import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/primitives';
import { spacing } from '@/design-system';

// Renders a loud, unmissable strip when Today is showing the dev fixture.
// Never renders in production builds.
export function DevFixtureBanner() {
  if (!__DEV__) return null;
  return (
    <View style={styles.wrap}>
      <View style={styles.dot} />
      <Text variant="caption" style={[styles.text, { color: '#fff6ec' }]}>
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
    backgroundColor: '#b3261e',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: 999,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff6ec',
  },
  text: {
    flex: 1,
    fontFamily: 'Jost_500Medium',
  },
});
