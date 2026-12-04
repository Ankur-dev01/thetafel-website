import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { palette, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import type { MeTab } from '@/api/me';
import { canOpenAppTab } from '@/lib/appTabs';
import { useMeStore } from '@/state/meStore';

type Action = {
  labelKey: string;
  hintKey: string;
  href: `/${MeTab}`;
  tab: MeTab;
  glyph: string;
};

const ACTIONS: readonly Action[] = [
  { labelKey: 'quick_actions.bookings', hintKey: 'quick_actions.bookingsHint', href: '/bookings', tab: 'bookings', glyph: '⌘' },
  { labelKey: 'quick_actions.orders', hintKey: 'quick_actions.ordersHint', href: '/orders', tab: 'orders', glyph: '❯' },
  { labelKey: 'quick_actions.tables', hintKey: 'quick_actions.tablesHint', href: '/tables', tab: 'tables', glyph: '▦' },
  { labelKey: 'quick_actions.menu', hintKey: 'quick_actions.menuHint', href: '/menu', tab: 'menu', glyph: '☰' },
] as const;

export function QuickActions() {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  // APP-12: only tabs the route guard lets this role open (service has no
  // Menu tab; the tile used to do nothing).
  const me = useMeStore((s) => s.data);
  const actions = ACTIONS.filter((a) => canOpenAppTab(me, a.tab));
  if (actions.length === 0) return null;
  return (
    <Card>
      <Text variant="h3">{t("inline_text.jumpInto")}</Text>
      <View style={styles.grid}>
        {actions.map((a) => (
          <Pressable
            key={a.labelKey}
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
              <Text variant="bodyStrong">{t(a.labelKey)}</Text>
              <Text tone="secondary" variant="caption" numberOfLines={1}>
                {t(a.hintKey)}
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

const makeStyles = (semantic: Semantic) => StyleSheet.create({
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
