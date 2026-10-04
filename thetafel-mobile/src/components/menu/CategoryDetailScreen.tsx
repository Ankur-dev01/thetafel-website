import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Card, ErrorState, useToast } from '@/components/composite';
import { Text } from '@/components/primitives';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { palette, semantic, spacing } from '@/design-system';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useMenu } from '@/hooks/useMenu';
import type { MenuItem } from '@/lib/menu/types';

import { EmptyMenu } from './EmptyMenu';
import { ItemsList } from './ItemsList';
import { MenuSkeleton } from './MenuSkeleton';

export function CategoryDetailScreen() {
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const navigation = useNavigation();
  const menu = useMenu();
  const toast = useToast();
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
    navigation.setOptions({ title: category?.name_nl ?? 'Category' });
  }, [navigation, category]);

  function surface(err: { kind: string; status: number; message: string }, verb: string) {
    if (err.kind === 'UNAUTHENTICATED') {
      toast.show('Not connected to production yet.', 'error');
      return;
    }
    if (err.status === 403 || err.kind === 'FORBIDDEN') {
      toast.show("You don't have permission to modify the menu.", 'error');
      return;
    }
    if (err.status === 429) {
      toast.show('Slow down — please try again in a moment.', 'error');
      return;
    }
    toast.show(err.message || `Failed to ${verb}.`, 'error');
  }

  async function handleToggleAvailable(item: MenuItem, next: boolean) {
    const result = await menu.setAvailability(item.id, next);
    if (result.ok) {
      toast.show(next ? 'Marked available.' : 'Marked 86.', 'success');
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
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {menu.source === 'fixture' ? <DevFixtureBanner /> : null}

        {menu.loading && !menu.data ? (
          <MenuSkeleton />
        ) : menu.error ? (
          <Card>
            <ErrorState
              title="Menu data is not connected yet"
              message={menu.error.message}
              onRetry={menu.refresh}
            />
          </Card>
        ) : !category ? (
          <Card>
            <ErrorState
              title="Category not found"
              message="It may have been deleted or the link is stale."
              onRetry={menu.refresh}
            />
          </Card>
        ) : (
          <>
            <Card>
              <Text variant="overline" tone="accent">
                CATEGORY
              </Text>
              <Text variant="h2" style={{ marginTop: spacing.xs }}>
                {category.name_nl}
              </Text>
              {category.name_en ? (
                <Text tone="secondary" style={{ marginTop: 2 }}>
                  {category.name_en}
                </Text>
              ) : null}
              <Text tone="muted" variant="caption" style={{ marginTop: spacing.sm }}>
                {items.length} item{items.length === 1 ? '' : 's'}
                {category.window_start && category.window_end
                  ? ` · window ${category.window_start}–${category.window_end}`
                  : ''}
              </Text>
            </Card>

            {items.length === 0 ? (
              <EmptyMenu
                title="No items in this category"
                description="Add your first item to start filling this category."
                actionLabel="Add item"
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add item"
          onPress={() => router.push(`/menu/item/new?category=${category.id}`)}
          style={({ pressed }) => [
            styles.fab,
            { bottom: bottomInset },
            pressed && { opacity: 0.85 },
          ]}>
          <Text tone="inverse" style={styles.fabGlyph}>
            ＋
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: palette.amber,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: palette.amber,
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabGlyph: {
    fontSize: 30,
    lineHeight: 32,
    fontFamily: 'Jost_500Medium',
  },
});
