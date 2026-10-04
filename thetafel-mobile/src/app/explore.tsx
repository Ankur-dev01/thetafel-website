import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/design-system/tokens';

export default function ExplorePlaceholderScreen() {
  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>THE TAFEL · PLACEHOLDER</Text>
          <Text style={styles.title}>Explore tab</Text>
          <Text style={styles.body}>
            Placeholder route so the template tab bar keeps rendering. Phase 4
            replaces this with the real Tafel navigation (Today, Bookings,
            Orders, Tables, More).
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.night,
  },
  safe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  card: {
    backgroundColor: colors.cream,
    borderRadius: radius.card,
    padding: spacing.xl,
    gap: spacing.md,
    width: '100%',
    maxWidth: 480,
  },
  eyebrow: {
    color: colors.amber,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: '600',
  },
  title: {
    color: colors.earth,
    fontSize: 24,
    fontWeight: '600',
  },
  body: {
    color: colors.earthMid,
    fontSize: 15,
    lineHeight: 22,
  },
});
