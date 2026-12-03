import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Text } from '@/components/primitives';
import { fontFamily, palette, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useRestaurantTime } from '@/hooks/useRestaurantTime';
import { useT } from '@/i18n';
import { addDays, formatCivilDate, relativeDay } from '@/lib/time/restaurantTime';

type Props = {
  civilDate: string; // YYYY-MM-DD
  onChange: (nextCivilDate: string) => void;
};

// All day maths happen on the RESTAURANT's calendar (APP-8): "Today" is the
// restaurant's today, not the phone's, and labels use the app language.
export function DayNavigator({ civilDate, onChange }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const { today, locale } = useRestaurantTime();
  const isToday = civilDate === today;
  const rel = relativeDay(civilDate, today);
  const label = rel ? t(`bookings.day.${rel}`) : formatCivilDate(civilDate, locale, 'short');
  return (
    <View style={styles.wrap}>
      <Arrow
        direction="prev"
        label={t('bookings.day.previous')}
        onPress={() => onChange(addDays(civilDate, -1))}
      />
      <View style={styles.center}>
        <Text variant="h2" numberOfLines={1}>
          {label}
        </Text>
        <Text variant="caption" tone="muted">
          {formatCivilDate(civilDate, locale, 'long')}
        </Text>
        {!isToday ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onChange(today)}
            hitSlop={8}
            style={styles.todayBtn}>
            <Text tone="accent" variant="caption">
              {t('bookings.day.backToToday')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Arrow
        direction="next"
        label={t('bookings.day.next')}
        onPress={() => onChange(addDays(civilDate, 1))}
      />
    </View>
  );
}

function Arrow({
  direction,
  label,
  onPress,
}: {
  direction: 'prev' | 'next';
  label: string;
  onPress: () => void;
}) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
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
