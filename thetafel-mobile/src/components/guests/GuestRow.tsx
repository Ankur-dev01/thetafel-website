import { Pressable, StyleSheet, View } from 'react-native';

import { Badge, Text } from '@/components/primitives';
import { palette, radius, semantic, spacing } from '@/design-system';
import type { GuestRow as GuestRowData } from '@/api/guests';
import { formatEuros } from '@/lib/format';

type Props = {
  guest: GuestRowData;
  onPress: (id: string) => void;
};

// A compact row for the paginated guest list. Mirrors the website's columns
// (name · contact · visits · last visit · spend · VIP) in a vertical layout.
export function GuestRow({ guest, onPress }: Props) {
  const contact =
    guest.email && guest.phone
      ? `${guest.email} · ${guest.phone}`
      : (guest.email ?? guest.phone ?? '—');
  const lastVisit = guest.lastVisit ? formatCivilDate(guest.lastVisit) : '—';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Guest ${guest.name || 'unnamed'}`}
      onPress={() => onPress(guest.id)}
      android_ripple={{ color: 'rgba(30,21,8,0.05)' }}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <View style={styles.titleRow}>
        <Text variant="body" style={styles.name}>
          {guest.name || 'Unnamed guest'}
        </Text>
        {guest.vip ? <Badge label="VIP" tone="accent" style={styles.vip} /> : null}
      </View>
      <Text tone="muted" numberOfLines={1} style={styles.contact}>
        {contact}
      </Text>
      <View style={styles.meta}>
        <Text tone="secondary" style={styles.metaItem}>
          {guest.visits} {guest.visits === 1 ? 'visit' : 'visits'}
        </Text>
        <Text tone="muted" style={styles.metaDot}>·</Text>
        <Text tone="secondary" style={styles.metaItem}>
          {lastVisit}
        </Text>
        <Text tone="muted" style={styles.metaDot}>·</Text>
        <Text tone="secondary" style={styles.metaItem}>
          {formatEuros(guest.spendCents)}
        </Text>
      </View>
    </Pressable>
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

const styles = StyleSheet.create({
  row: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
    borderRadius: radius.card,
  },
  rowPressed: {
    backgroundColor: semantic.bg.muted,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  name: {
    flex: 1,
    color: palette.earth,
  },
  vip: {
    paddingHorizontal: spacing.sm,
  },
  contact: {
    marginTop: spacing.xxs,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  metaItem: {
    fontSize: 13,
  },
  metaDot: {
    fontSize: 13,
  },
});
