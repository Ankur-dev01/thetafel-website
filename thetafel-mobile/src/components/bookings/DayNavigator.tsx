import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon, PressableScale } from '@/components/kit';
import { IconButton, Text } from '@/components/primitives';
import { fontFamily, radius, spacing, type Semantic } from '@/design-system';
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
// Redesign: a white day card with round arrow buttons either side, the day
// in condensed caps and the full date in mono below.
export function DayNavigator({ civilDate, onChange }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const { today, locale } = useRestaurantTime();
  const isToday = civilDate === today;
  const rel = relativeDay(civilDate, today);
  const label = rel ? t(`bookings.day.${rel}`) : formatCivilDate(civilDate, locale, 'short');
  const backLabel = t('bookings.day.backToToday').replace(/^←\s*/, '');
  return (
    <View style={styles.outer}>
      <View style={styles.wrap}>
        <IconButton
          icon="chevL"
          variant="filled"
          accessibilityLabel={t('bookings.day.previous')}
          onPress={() => onChange(addDays(civilDate, -1))}
        />
        <Animated.View key={civilDate} entering={FadeIn.duration(220)} style={styles.center}>
          <Text variant="h2" numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.date} numberOfLines={1}>
            {formatCivilDate(civilDate, locale, 'long')}
          </Text>
        </Animated.View>
        <IconButton
          icon="chevR"
          variant="filled"
          accessibilityLabel={t('bookings.day.next')}
          onPress={() => onChange(addDays(civilDate, 1))}
        />
      </View>
      {!isToday ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={() => onChange(today)}
          hitSlop={8}
          style={({ pressed }) => [styles.todayBtn, pressed && { backgroundColor: semantic.ink.pressed }]}>
          <Icon name="today" size={15} color={semantic.ink.fg} />
          <Text style={[styles.todayText, { color: semantic.ink.fg }]}>{backLabel}</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  outer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    alignItems: 'center',
    gap: spacing.sm,
  },
  wrap: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.row,
    backgroundColor: semantic.bg.elevated,
    borderWidth: 1,
    borderColor: semantic.border.default,
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  date: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: semantic.text.muted,
    marginTop: 2,
  },
  todayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: semantic.ink.bg,
  },
  todayText: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 13,
  },
});
