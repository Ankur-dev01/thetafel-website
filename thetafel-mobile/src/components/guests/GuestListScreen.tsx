import { router } from 'expo-router';
import { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
    router.push({ pathname: '/guests/[id]', params: { id } });
  }, []);

  const subtitle = useMemo(() => {
    if (g.loading) return 'Loading…';
    if (g.error) return 'Could not load guests.';
    const base = `${g.total} ${g.total === 1 ? 'guest' : 'guests'}`;
    return g.query.length > 0 ? `${base} match` : base;
  }, [g.loading, g.error, g.total, g.query]);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader showBack eyebrow={t('shell.eyebrow')} title={t('guests.title')} subtitle={subtitle} />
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
      </SafeAreaView>

      {g.error ? (
        <View style={styles.body}>
          <Card>
            <ErrorStateFromKind kind={g.error.kind} onRetry={g.refresh} />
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
                  label={g.loadingMore ? 'Loading…' : 'Load more'}
                  loading={g.loadingMore}
                  onPress={g.loadMore}
                />
                <Text tone="muted" style={styles.footerMeta}>
                  Showing {g.rows.length} of {g.total}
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
  kind,
  onRetry,
}: {
  kind: string;
  onRetry: () => void;
}) {
  const title =
    kind === 'UNAUTHENTICATED'
      ? 'Please sign in again'
      : kind === 'FORBIDDEN'
        ? 'You can’t view guests'
        : kind === 'UNKNOWN' && (kind as string) === 'upgrade_required'
          ? 'Upgrade required'
          : 'Could not load guests';
  const message =
    kind === 'UNAUTHENTICATED'
      ? 'Your session may have expired. Sign in and try again.'
      : kind === 'FORBIDDEN'
        ? 'This account doesn’t have permission to view the guest list.'
        : 'The guest list couldn’t load. Pull to refresh or try again.';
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
    backgroundColor: palette.stoneLight,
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
