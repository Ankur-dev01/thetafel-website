import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, ErrorState, useToast } from '@/components/composite';
import { Text } from '@/components/primitives';
import { ScreenHeader } from '@/components/shell';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useMenu } from '@/hooks/useMenu';
import type { CategoryPatch, MenuCategory } from '@/lib/menu/types';

import { CategoriesList } from './CategoriesList';
import { CategoryDeleteConfirm } from './CategoryDeleteConfirm';
import { CategoryEditSheet } from './CategoryEditSheet';
import { EmptyMenu } from './EmptyMenu';
import { MenuSkeleton } from './MenuSkeleton';

export function MenuCategoriesScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const menu = useMenu();
  const toast = useToast();
  const bottomInset = useBottomContentInset();

  const [editing, setEditing] = useState<MenuCategory | null>(null);
  const [sheetOpen, setSheetOpen] = useState<'edit' | 'create' | null>(null);
  const [deleting, setDeleting] = useState<MenuCategory | null>(null);
  const [busy, setBusy] = useState<'save' | 'reorder' | 'delete' | null>(null);

  const sorted = useMemo(() => {
    if (!menu.data) return [];
    return [...menu.data.categories].sort(
      (a, b) => (a.display_order ?? 0) - (b.display_order ?? 0),
    );
  }, [menu.data]);

  function surface(err: { kind: string; status: number; message: string }, verb: string) {
    if (err.kind === 'UNAUTHENTICATED') {
      toast.show(t('common_toasts.notConnected'), 'error');
      return;
    }
    if (err.status === 403 || err.kind === 'FORBIDDEN') {
      toast.show("You don't have permission to modify the menu.", 'error');
      return;
    }
    if (err.status === 429) {
      toast.show(t('common_toasts.rateLimited'), 'error');
      return;
    }
    if (err.status === 409) {
      toast.show(
        "Category still has items — move or delete them first before deleting the category.",
        'error',
      );
      return;
    }
    toast.show(err.message || `Failed to ${verb}.`, 'error');
  }

  async function handleSubmit(patch: CategoryPatch) {
    setBusy('save');
    const result = editing
      ? await menu.updateCategory(editing.id, patch)
      : await menu.createCategory(patch);
    setBusy(null);
    if (result.ok) {
      setSheetOpen(null);
      setEditing(null);
      toast.show(editing ? 'Category updated.' : 'Category created.', 'success');
    } else {
      surface(result.error, editing ? 'update category' : 'create category');
    }
  }

  async function handleMove(fromIndex: number, toIndex: number) {
    if (toIndex < 0 || toIndex >= sorted.length) return;
    const next = [...sorted];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    const orderedIds = next.map((c) => c.id);
    setBusy('reorder');
    const result = await menu.reorderCategories(orderedIds);
    setBusy(null);
    if (!result.ok) surface(result.error, 'reorder categories');
  }

  async function handleConfirmDelete() {
    if (!deleting) return;
    setBusy('delete');
    const result = await menu.deleteCategory(deleting.id);
    setBusy(null);
    if (result.ok) {
      setDeleting(null);
      toast.show(t('menu_toasts.categoryDeleted'), 'success');
    } else {
      surface(result.error, 'delete category');
    }
  }

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          eyebrow={t('shell.eyebrow')}
          title={t('menu.title')}
          subtitle={
            menu.fetchedAt
              ? `Updated ${menu.fetchedAt.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}${menu.source === 'fixture' ? ' · dev fixture' : ''}`
              : 'Categories, items, availability and photos.'
          }
        />
      </SafeAreaView>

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
              title={t('menu.notConnected')}
              message={
                menu.error.message ||
                'The dashboard menu read endpoint is not available in this environment.'
              }
              onRetry={menu.refresh}
            />
          </Card>
        ) : sorted.length === 0 ? (
          <EmptyMenu
            title={t("empty.noCategoriesYet")}
            description="Add your first category — Starters, Mains, Drinks — to get going."
            actionLabel="Add category"
            onAction={() => {
              setEditing(null);
              setSheetOpen('create');
            }}
          />
        ) : (
          <>
            <CategoriesList
              categories={sorted}
              onOpen={(c) => router.push(`/menu/${c.id}`)}
              onEdit={(c) => {
                setEditing(c);
                setSheetOpen('edit');
              }}
              onMove={handleMove}
              disabled={busy !== null}
            />

            {deleting ? (
              <Card>
                <Text tone="secondary" variant="caption" style={{ textAlign: 'center' }}>
                  Long-press a category on the website to delete (mobile
                  delete confirms below).
                </Text>
              </Card>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* FAB for add-category */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("a11y_labels.addCategory")}
        onPress={() => {
          setEditing(null);
          setSheetOpen('create');
        }}
        style={({ pressed }) => [
          styles.fab,
          { bottom: bottomInset },
          pressed && { opacity: 0.85 },
        ]}>
        <Text tone="inverse" style={styles.fabGlyph}>
          ＋
        </Text>
      </Pressable>

      <CategoryEditSheet
        visible={sheetOpen !== null}
        initial={sheetOpen === 'edit' ? editing : null}
        submitting={busy === 'save'}
        onDismiss={() => {
          if (busy === 'save') return;
          setSheetOpen(null);
          setEditing(null);
        }}
        onSubmit={handleSubmit}
      />

      <CategoryDeleteConfirm
        visible={deleting !== null}
        category={deleting}
        onDismiss={() => (busy === 'delete' ? undefined : setDeleting(null))}
        onConfirm={handleConfirmDelete}
      />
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
