// Shared heading pieces for the analytics cards (redesign): an icon disc,
// a condensed caps title and an optional muted hint, plus a mono section
// label used above each chart.

import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';

import { Text } from '@/components/primitives';
import { Icon, type IconName } from '@/components/kit';
import { spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

export function CardHead({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  const { semantic } = useTheme();
  return (
    <View style={styles.head}>
      <View style={[styles.disc, { backgroundColor: semantic.tone.progress.bg }]}>
        <Icon name={icon} size={20} color={semantic.tone.progress.fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="h2" numberOfLines={2}>
          {title}
        </Text>
        {hint ? (
          <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
            {hint}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function SectionLabel({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text variant="overline" tone="muted" style={[styles.label, style]}>
      {children}
    </Text>
  );
}

/** Footer fact: muted label on the left, mono value on the right. */
export function FactRow({ label, value }: { label: string; value: string }) {
  const { semantic } = useTheme();
  return (
    <View style={[styles.fact, { backgroundColor: semantic.bg.muted }]}>
      <Text variant="caption" tone="muted" style={{ flex: 1 }}>
        {label}
      </Text>
      <Text variant="num">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  disc: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  label: { marginBottom: spacing.sm },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: 14,
    gap: spacing.md,
  },
});
