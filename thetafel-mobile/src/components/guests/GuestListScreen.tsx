import { router } from 'expo-router';
import { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';

import type { TafelApiError } from '@/api';
import { Card, ErrorState } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { ScreenHeader } from '@/components/shell';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useGuests } from '@/hooks/useGuests';

import { EmptyGuests } from './EmptyGuests';
import { GuestRow } from './GuestRow';

export function GuestListScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const g = useGuests();
  const bottomInset = useBottomContentInset();

  const onPressGuest = useCallback((id: string) => {
    router.push({ pathname: '/settings/guest/[id]', params: { id } });
  }, []);

  const subtitle = useMemo(() => {
    if (g.loading) return t('guests_ui.loading');
    if (g.error) return g.error.status === 402 ? '' : t('guests_ui.loadError');
    const base = g.total === 1 ? t('guests_ui.countOne') : t('guests_ui.count', { count: g.total });
    return g.query.length > 0 ? t('guests_ui.match', { base }) : base;
  }, [g.loading, g.error, g.total, g.query, t]);

  return (
    <View style={styles.root}>
      <View style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader showBack title={t('guests.title')} subtitle={subtitle} />
        <View style={styles.searchWrap}>
          <Input
            placeholder={t("misc_fields.guestSearchPlaceholder")}
            value={g.query}
            onChangeText={g.setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            maxLength={80}
          />
        </View>
      </View>

      {g.error ? (
        <View style={styles.body}>
          <Card>
            <ErrorStateFromKind error={g.error} onRetry={g.refresh} />
          </Card>
        </View>
      ) : (
        <FlatList
          data={g.rows}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <GuestRow guest={item} onPress={onPressGuest} />}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomInset }]}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          refreshControl={
            <RefreshControl refreshing={g.refreshing} onRefresh={g.refresh} tintColor={palette.amber} />
          }
          ListEmptyComponent={
            g.loading ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator color={palette.amber} />
              </View>
            ) : (
              <View style={styles.body}>
                <Card>
                  <EmptyGuests query={g.query} />
                </Card>
              </View>
            )
          }
          ListFooterComponent={
            g.rows.length > 0 && g.rows.length < g.total ? (
              <View style={styles.footer}>
                <Button
                  variant="secondary"
                  label={g.loadingMore ? t('guests_ui.loading') : t('guests_ui.loadMore')}
                  loading={g.loadingMore}
                  onPress={g.loadMore}
                />
                <Text tone="muted" style={styles.footerMeta}>
                  {t('guests_ui.showing', { shown: g.rows.length, total: g.total })}
                </Text>
              </View>
            ) : null
          }
        />
      )}
    </View>
  );
}

function ErrorStateFromKind({
  error,
  onRetry,
}: {
  error: TafelApiError;
  onRetry: () => void;
}) {
  const { t } = useT();
  const { kind } = error;
  // 402: guests aren't part of the restaurant's plan. Trying again won't help, so no retry button.
  if (error.status === 402) {
    return <ErrorState title={t('guests_ui.upgrade')} message={t('errors.upgrade_required')} />;
  }
  const title =
    kind === 'UNAUTHENTICATED'
      ? t('guests_ui.signIn')
      : kind === 'FORBIDDEN'
        ? t('guests_ui.forbidden')
        : t('guests_ui.loadErrorTitle');
  const message =
    kind === 'UNAUTHENTICATED'
      ? t('guests_ui.sessionBody')
      : kind === 'FORBIDDEN'
        ? t('guests_ui.forbiddenBody')
        : t('guests_ui.loadErrorBody');
  return <ErrorState title={title} message={message} onRetry={onRetry} />;
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: { flex: 1, backgroundColor: semantic.bg.default },
  searchWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  body: {
    padding: spacing.lg,
  },
  listContent: {
    paddingBottom: spacing.xxxl,
    paddingHorizontal: spacing.sm,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: spacing.lg,
    backgroundColor: semantic.border.default,
  },
  loadingWrap: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
  },
  footer: {
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  footerMeta: {
    fontSize: 12,
  },
});
