import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Text } from '@/components/primitives';
import { fontFamily, palette, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  civilDate: string; // YYYY-MM-DD
  onChange: (nextCivilDate: string) => void;
};

function parse(civilDate: string): Date {
  const [y, m, d] = civilDate.split('-').map((s) => parseInt(s, 10));
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function format(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shift(civilDate: string, days: number): string {
  const d = parse(civilDate);
  d.setDate(d.getDate() + days);
  return format(d);
}

function today(): string {
  return format(new Date());
}

function labelFor(civilDate: string): string {
  const d = parse(civilDate);
  const t = new Date();
  const same = d.toDateString() === t.toDateString();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (same) return 'Today';
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function DayNavigator({ civilDate, onChange }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const isToday = civilDate === today();
  return (
    <View style={styles.wrap}>
      <Arrow direction="prev" onPress={() => onChange(shift(civilDate, -1))} />
      <View style={styles.center}>
        <Text variant="h2" numberOfLines={1}>
          {labelFor(civilDate)}
        </Text>
        <Text variant="caption" tone="muted">
          {parse(civilDate).toLocaleDateString(undefined, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </Text>
        {!isToday ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onChange(today())}
            hitSlop={8}
            style={styles.todayBtn}>
            <Text tone="accent" variant="caption">
              ← Back to today
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Arrow direction="next" onPress={() => onChange(shift(civilDate, 1))} />
    </View>
  );
}

function Arrow({
  direction,
  onPress,
}: {
  direction: 'prev' | 'next';
  onPress: () => void;
}) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={direction === 'prev' ? 'Previous day' : 'Next day'}
      onPress={onPress}
      hitSlop={12}
      style={({ pressed }) => [
        styles.arrow,
        pressed && { backgroundColor: semantic.bg.subtle },
      ]}>
      <Text style={styles.arrowGlyph}>{direction === 'prev' ? '‹' : '›'}</Text>
    </Pressable>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  arrow: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: semantic.bg.muted,
  },
  arrowGlyph: {
    fontSize: 24,
    lineHeight: 28,
    color: palette.earth,
    fontFamily: fontFamily.bodySemibold,
  },
  todayBtn: {
    marginTop: spacing.xs,
    paddingVertical: 2,
  },
});
