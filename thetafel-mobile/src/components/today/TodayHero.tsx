import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Logo } from '@/components/brand';
import { Text } from '@/components/primitives';
import { fontFamily, radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  eyebrow: string;
  title: string;
  subtitle?: string;
};

// Shift greeting (redesign): an ink block in both themes — orange mono
// eyebrow, cream condensed-caps line, and the Tafel mark as a quiet
// watermark. Always cream text (it never sits on a light surface).
export function TodayHero({ eyebrow, title, subtitle }: Props) {
  const { isDark } = useTheme();
  // The entering animation sits on an outer wrapper without clipping: on
  // Android a clipped (overflow hidden + radius) view that also runs a layout
  // animation can paint its children blank. The clipped ink block inside is
  // a plain View, and the text sits above the watermark explicitly.
  return (
    <Animated.View entering={FadeInDown.duration(200)}>
      {/* Always a 1px border: on Android a clipped, rounded view with no
          border painted its content blank (light mode, where the border was
          left out). In light mode the border is the block's own colour. */}
      <View style={[styles.hero, { borderColor: isDark ? 'rgba(255,246,236,0.08)' : '#101010' }]}>
        <View style={styles.watermark} pointerEvents="none">
          <Logo variant="mark" tone="amber" size={170} style={{ opacity: 0.11 }} />
        </View>
        <View style={styles.content}>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text variant="displayL" style={{ marginTop: spacing.sm, color: '#fff6ec' }}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={{ marginTop: spacing.sm, color: 'rgba(255,246,236,0.72)' }} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: {
    overflow: 'hidden',
    borderRadius: radius.block,
    borderWidth: 1,
    backgroundColor: '#101010',
    padding: spacing.xl,
    paddingTop: spacing.xxl,
    minHeight: 190,
    justifyContent: 'flex-end',
  },
  watermark: { position: 'absolute', right: -46, bottom: -40, zIndex: 0 },
  content: { zIndex: 1 },
  eyebrow: {
    color: '#ff8d34',
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
