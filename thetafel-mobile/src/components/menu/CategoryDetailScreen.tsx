import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Card, ErrorState, Notice, useToast } from '@/components/composite';
import { Text } from '@/components/primitives';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Fab, Pill } from '@/components/kit';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { fontFamily, motion, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useMenu } from '@/hooks/useMenu';
import type { MenuItem } from '@/lib/menu/types';
import { useT } from '@/i18n';

import { EmptyMenu } from './EmptyMenu';
import { ItemsList } from './ItemsList';
import { MenuSkeleton } from './MenuSkeleton';
import { errorMessage } from '@/lib/apiErrors';
import { localisedName, secondaryName } from '@/lib/localisedName';

export function CategoryDetailScreen() {
  const { semantic, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const navigation = useNavigation();
  const menu = useMenu();
  const toast = useToast();
  const { t, i18n } = useT();
  const bottomInset = useBottomContentInset();

  const category = useMemo(() => {
    if (!menu.data || !categoryId) return null;
    return menu.data.categories.find((c) => c.id === categoryId) ?? null;
  }, [menu.data, categoryId]);

  const items = useMemo(() => {
    if (!menu.data || !categoryId) return [] as MenuItem[];
    return [...menu.data.items]
      .filter((i) => i.category_id === categoryId)
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
  }, [menu.data, categoryId]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: category ? localisedName(category.name_nl, category.name_en, i18n.language) : t('menu_ui.category'),
    });
  }, [navigation, category, i18n.language, t]);

  function surface(err: { kind: string; status: number; message: string }, verb: string) {
    if (err.kind === 'UNAUTHENTICATED') {
      toast.show(t('common_toasts.notConnected'), 'error');
      return;
    }
    if (err.status === 403 || err.kind === 'FORBIDDEN') {
      toast.show(t('perm_toasts.editMenu'), 'error');
      return;
    }
    if (err.status === 429) {
      toast.show(t('common_toasts.rateLimited'), 'error');
      return;
    }
    toast.show(errorMessage(err, t), 'error');
  }

  async function handleToggleAvailable(item: MenuItem, next: boolean) {
    const result = await menu.setAvailability(item.id, next);
    if (result.ok) {
      toast.show(next ? t('menu_toasts.markedAvailable') : t('menu_toasts.marked86'), 'success');
    } else {
      surface(result.error, 'toggle availability');
    }
  }

  async function handleMove(fromIndex: number, toIndex: number) {
    if (!category) return;
    if (toIndex < 0 || toIndex >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    const orderedIds = next.map((i) => i.id);
    const result = await menu.reorderItems(category.id, orderedIds);
    if (!result.ok) surface(result.error, 'reorder items');
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: bottomInset + 80 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={menu.refreshing}
            onRefresh={menu.refresh}
            tintColor={semantic.accent.primary}
            colors={[semantic.accent.primary]}
            progressBackgroundColor={semantic.bg.elevated}
          />
        }>
        {menu.source === 'fixture' ? <DevFixtureBanner /> : null}
        {menu.error && menu.data ? (
          <Notice tone="attention">{t('menu_ui.staleNotice')}</Notice>
        ) : null}

        {menu.loading && !menu.data ? (
          <MenuSkeleton />
        ) : menu.error && !menu.data ? (
          <Card>
            <ErrorState
              title={t('empty.menuLoadFailed')}
              message={errorMessage(menu.error, t)}
              onRetry={menu.refresh}
            />
          </Card>
        ) : !category ? (
          <Card>
            <ErrorState
              title={t("empty.categoryNotFound")}
              message={t('menu_ui.catNotFoundBody')}
              onRetry={menu.refresh}
            />
          </Card>
        ) : (
          <>
            <Animated.View
              entering={FadeInDown.duration(motion.enter)}
              style={[styles.hero, isDark && styles.heroDarkEdge]}>
              <Text style={styles.heroEyebrow}>{t('menu_ui.category')}</Text>
              <Text variant="displayL" style={{ color: '#fff6ec', marginTop: spacing.sm }} numberOfLines={2}>
                {localisedName(category.name_nl, category.name_en, i18n.language)}
              </Text>
              {secondaryName(category.name_nl, category.name_en, i18n.language) ? (
                <Text style={styles.heroSub}>
                  {secondaryName(category.name_nl, category.name_en, i18n.language)}
                </Text>
              ) : null}
              <View style={styles.heroMeta}>
                <Pill tone="onShell" icon="menu" num>
                  {items.length === 1 ? t('menu_ui.itemsOne') : t('menu_ui.items', { count: items.length })}
                </Pill>
                {category.window_start && category.window_end ? (
                  <Pill tone="onShell" icon="clock" num>
                    {`${category.window_start}–${category.window_end}`}
                  </Pill>
                ) : null}
              </View>
            </Animated.View>

            {items.length === 0 ? (
              <EmptyMenu
                title={t("empty.noItemsInCategory")}
                description={t('menu_ui.emptyItemsBody')}
                actionLabel={t('menu_ui.addItem')}
                onAction={() =>
                  router.push(`/menu/item/new?category=${category.id}`)
                }
              />
            ) : (
              <ItemsList
                items={items}
                onOpen={(item) => router.push(`/menu/item/${item.id}`)}
                onToggleAvailable={handleToggleAvailable}
                onMove={handleMove}
              />
            )}
          </>
        )}
      </ScrollView>

      {category ? (
        <Fab
          accessibilityLabel={t("a11y_labels.addItem")}
          onPress={() => router.push(`/menu/item/new?category=${category.id}`)}
          style={{ bottom: bottomInset }}
        />
      ) : null}
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  hero: {
    borderRadius: radius.block,
    backgroundColor: '#101010',
    padding: spacing.xl,
  },
  heroDarkEdge: {
    borderWidth: 1,
    borderColor: 'rgba(255,246,236,0.08)',
  },
  heroEyebrow: {
    color: '#ff8d34',
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  heroSub: {
    color: 'rgba(255,246,236,0.66)',
    fontFamily: fontFamily.body,
    fontSize: 15,
    marginTop: 2,
  },
  heroMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
