import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { palette, radius, semantic, spacing } from '@/design-system';

type Action = {
  label: string;
  hint: string;
  href: Parameters<typeof router.push>[0];
  glyph: string;
};

const ACTIONS: readonly Action[] = [
  { label: 'Bookings', hint: 'List, walk-in, seat', href: '/bookings', glyph: '⌘' },
  { label: 'Orders', hint: 'Mark ready, close', href: '/orders', glyph: '❯' },
  { label: 'Tables', hint: 'Zones and tabs', href: '/tables', glyph: '▦' },
  { label: 'Menu', hint: 'Items and availability', href: '/menu', glyph: '☰' },
] as const;

export function QuickActions() {
  return (
    <Card>
      <Text variant="h3">Jump into</Text>
      <View style={styles.grid}>
        {ACTIONS.map((a) => (
          <Pressable
            key={a.label}
            accessibilityRole="button"
            onPress={() => router.push(a.href)}
            style={({ pressed }) => [
              styles.tile,
              pressed && { backgroundColor: semantic.bg.subtle },
            ]}>
            <View style={styles.glyphWrap}>
              <Text style={styles.glyph}>{a.glyph}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{a.label}</Text>
              <Text tone="secondary" variant="caption" numberOfLines={1}>
                {a.hint}
              </Text>
            </View>
            <Text tone="muted" style={styles.chev}>
              ›
            </Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: semantic.bg.muted,
  },
  glyphWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.amberLight,
  },
  glyph: {
    fontSize: 18,
    lineHeight: 22,
    color: palette.amberDark,
    fontFamily: 'Jost_600SemiBold',
  },
  chev: {
    fontSize: 22,
  },
});
