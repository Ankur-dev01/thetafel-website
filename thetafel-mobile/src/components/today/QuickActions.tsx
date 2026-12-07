import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { Icon, PressableScale, SectionTitle, type IconName } from '@/components/kit';
import { radius, spacing, type Semantic } from '@/design-system';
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
  icon: IconName;
};

const ACTIONS: readonly Action[] = [
  { labelKey: 'quick_actions.bookings', hintKey: 'quick_actions.bookingsHint', href: '/bookings', tab: 'bookings', icon: 'bookings' },
  { labelKey: 'quick_actions.orders', hintKey: 'quick_actions.ordersHint', href: '/orders', tab: 'orders', icon: 'orders' },
  { labelKey: 'quick_actions.tables', hintKey: 'quick_actions.tablesHint', href: '/tables', tab: 'tables', icon: 'tabs' },
  { labelKey: 'quick_actions.menu', hintKey: 'quick_actions.menuHint', href: '/menu', tab: 'menu', icon: 'menu' },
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
      <SectionTitle title={t('inline_text.jumpInto')} />
      <View style={styles.grid}>
        {actions.map((a) => (
          <PressableScale
            key={a.labelKey}
            accessibilityRole="button"
            scaleTo={0.97}
            onPress={() => router.push(a.href)}
            style={({ pressed }) => [styles.tile, pressed && { backgroundColor: semantic.bg.muted }]}>
            <View style={[styles.glyphWrap, { backgroundColor: semantic.ink.bg }]}>
              <Icon name={a.icon} size={20} color={semantic.ink.fg} />
            </View>
            <View style={{ gap: 2 }}>
              <Text variant="bodyStrong" numberOfLines={1}>{t(a.labelKey)}</Text>
              <Text tone="muted" variant="caption" numberOfLines={2}>
                {t(a.hintKey)}
              </Text>
            </View>
          </PressableScale>
        ))}
      </View>
    </Card>
  );
}

// Redesign: a 2×2 grid of soft tiles, each led by an ink icon disc.
const makeStyles = (semantic: Semantic) => StyleSheet.create({
  grid: {
    marginTop: spacing.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '46%',
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.row,
    backgroundColor: semantic.bg.subtle,
  },
  glyphWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
