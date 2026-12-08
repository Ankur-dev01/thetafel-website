import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Avatar } from '@/components/composite';
import { Icon, Pill, PressableScale } from '@/components/kit';
import { Text } from '@/components/primitives';
import { fontFamily, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import type { GuestRow as GuestRowData } from '@/api/guests';
import { formatEuros } from '@/lib/format';
import { useT } from '@/i18n';

type Props = {
  guest: GuestRowData;
  onPress: (id: string) => void;
};

// Redesign: initials disc, name with a VIP pill, contact line, then visits,
// last visit and spend in a quiet mono strip.
export function GuestRow({ guest, onPress }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const contact =
    guest.email && guest.phone
      ? `${guest.email} · ${guest.phone}`
      : (guest.email ?? guest.phone ?? '—');
  const lastVisit = guest.lastVisit ? formatCivilDate(guest.lastVisit) : '—';
  const name = guest.name || t('guests_ui.unnamed');

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t('guests_ui.a11y', { name })}
      onPress={() => onPress(guest.id)}
      scaleTo={0.985}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: semantic.bg.muted }]}>
      <Avatar name={guest.name ?? undefined} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.titleRow}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {name}
          </Text>
          {guest.vip ? (
            <Pill tone="attention" size="sm" icon="star">
              {t('guests_fields.vip')}
            </Pill>
          ) : null}
        </View>
        <Text tone="muted" variant="caption" numberOfLines={1}>
          {contact}
        </Text>
        <View style={styles.meta}>
          <Text style={styles.metaText}>
            {guest.visits === 1 ? t('guests_ui.visitsOne') : t('guests_ui.visits', { count: guest.visits })}
          </Text>
          <View style={styles.dot} />
          <Icon name="calendar" size={12} color={semantic.text.muted} />
          <Text style={styles.metaText}>{lastVisit}</Text>
          <View style={styles.dot} />
          <Text style={[styles.metaText, { color: semantic.text.primary }]}>{formatEuros(guest.spendCents)}</Text>
        </View>
      </View>
      <Icon name="chevR" size={18} color={semantic.text.muted} />
    </PressableScale>
  );
}

function formatCivilDate(iso: string): string {
  // The server returns a civil date (YYYY-MM-DD) or an ISO timestamp depending
  // on the field; render the day portion compactly without pulling in a lib.
  const day = iso.slice(0, 10);
  const [y, m, d] = day.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y.slice(2)}`;
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.row,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  metaText: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    color: semantic.text.secondary,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: semantic.text.muted,
  },
});
