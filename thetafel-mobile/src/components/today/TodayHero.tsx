import { StyleSheet, View } from 'react-native';

import { GradientBackdrop } from '@/components/brand';
import { Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';

type Props = {
  eyebrow: string;
  title: string;
  subtitle?: string;
};

export function TodayHero({ eyebrow, title, subtitle }: Props) {
  return (
    <View style={styles.hero}>
      <GradientBackdrop variant="heroCinematic" />
      <View style={styles.inner}>
        <Text variant="overline" tone="accent">
          {eyebrow}
        </Text>
        {/* The hero sits on a dark backdrop in both themes, so its text is
            always cream — `tone="inverse"` turns dark grey in dark mode. */}
        <Text variant="displayL" style={{ marginTop: spacing.sm, color: palette.cream }}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{ marginTop: spacing.sm, opacity: 0.85, color: palette.cream }}
            numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: palette.night,
    minHeight: 200,
    justifyContent: 'flex-end',
  },
  inner: {
    padding: spacing.xl,
  },
});
