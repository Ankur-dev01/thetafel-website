import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { TafelApiError } from '@/api';
import { Card, ErrorState, useToast } from '@/components/composite';
import { Button, StatusChip, Text } from '@/components/primitives';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useTabs } from '@/hooks/useTabs';
import { formatEuros, formatTime } from '@/lib/format';
import { elapsedTabLabel, isStale } from '@/lib/tabs/state';
import type { OpenTab } from '@/lib/tabs/types';
import { useT } from '@/i18n';
import { orderErrorKey } from '@/lib/orders/errors';

import { SettleTabSheet } from './SettleTabSheet';
import { TabActionsSheet } from './TabActionsSheet';
import { TabsSkeleton } from './TabsSkeleton';
import { WriteOffTabSheet } from './WriteOffTabSheet';
import { errorMessage } from '@/lib/apiErrors';

export function TabDetailScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const tabs = useTabs();
  const toast = useToast();
  const { t } = useT();

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('tables.tabDetailTitle') });
  }, [navigation, t]);

  const tab: OpenTab | null = useMemo(() => {
    if (!tabs.data) return null;
    return tabs.data.tabs.find((t) => t.id === id) ?? null;
  }, [tabs.data, id]);

  const [actionsOpen, setActionsOpen] = useState(false);
  const [settleOpen, setSettleOpen] = useState(false);
  const [writeOffOpen, setWriteOffOpen] = useState(false);
  const [busy, setBusy] = useState<'settle' | 'writeOff' | null>(null);
  const [serverReasonError, setServerReasonError] = useState(false);

  function surfaceError(err: TafelApiError, _verb: string) {
    if (err.kind === 'UNAUTHENTICATED') {
      toast.show(t('common_toasts.notConnected'), 'error');
      return;
    }
    // Server error taxonomy (see /api/dashboard/tabs/[id]/close route):
    //   invalid_body        → 400
    //   reason_required     → 400 (write-off only)
    //   not_found           → 404
    //   already_closed      → 409
    //   rate_limited        → 429
    const raw = err.message?.toLowerCase() ?? '';
    if (raw.includes('already_closed') || err.status === 409) {
      toast.show(t('tabs_toasts.alreadyClosed'), 'info');
      void tabs.refresh();
      return;
    }
    if (raw.includes('rate') || err.status === 429) {
      toast.show(t('common_toasts.rateLimited'), 'error');
      return;
    }
    if (raw.includes('reason_required')) {
      setServerReasonError(true);
      toast.show(t('tabs_toasts.writeOffReasonRequired'), 'error');
      return;
    }
    if (err.status === 403 || err.kind === 'FORBIDDEN') {
      toast.show("You don't have permission to close this tab.", 'error');
      return;
    }
    // Friendly NL/EN fallback, never the raw server code (APP-9).
    toast.show(t(orderErrorKey(err)), 'error');
  }

  async function handleSettle() {
    if (!tab) return;
    setBusy('settle');
    const result = await tabs.settle(tab.id);
    setBusy(null);
    if (result.ok) {
      setSettleOpen(false);
      setActionsOpen(false);
      toast.show(t('tabs_toasts.settled'), 'success');
    } else {
      surfaceError(result.error, 'settle tab');
    }
  }

  async function handleWriteOff(reason: string) {
    if (!tab) return;
    setServerReasonError(false);
    setBusy('writeOff');
    const result = await tabs.writeOff(tab.id, reason);
    setBusy(null);
    if (result.ok) {
      setWriteOffOpen(false);
      setActionsOpen(false);
      toast.show(t('tabs_toasts.writtenOff'), 'success');
    } else {
      surfaceError(result.error, 'write off tab');
    }
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={tabs.refreshing}
            onRefresh={tabs.refresh}
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {tabs.source === 'fixture' ? <DevFixtureBanner /> : null}

        {tabs.loading && !tabs.data ? (
          <TabsSkeleton />
        ) : tabs.error ? (
          <Card>
            <ErrorState
              title={t("errors_detail.tabLoad")}
              message={errorMessage(tabs.error, t)}
              onRetry={tabs.refresh}
            />
          </Card>
        ) : !tab ? (
          <Card>
            <ErrorState
              title={t("errors_detail.tabNotFound")}
              message="It may have been closed already, or the link is stale."
              onRetry={tabs.refresh}
            />
            <View style={{ height: spacing.md }} />
            <Button
              label={t("labels.backToTables")}
              variant="ghost"
              onPress={() => router.replace('/tables')}
            />
          </Card>
        ) : (
          <TabDetailBody tab={tab} />
        )}
      </ScrollView>

      {tab ? (
        <View style={styles.actionBar}>
          <Button
            label={t("tabs_fields.closeTab")}
            variant="destructive"
            onPress={() => setActionsOpen(true)}
            fullWidth
            size="lg"
          />
        </View>
      ) : null}

      <TabActionsSheet
        visible={actionsOpen}
        disabled={busy !== null}
        onDismiss={() => setActionsOpen(false)}
        onSettle={() => {
          setActionsOpen(false);
          setSettleOpen(true);
        }}
        onWriteOff={() => {
          setActionsOpen(false);
          setWriteOffOpen(true);
        }}
      />

      <SettleTabSheet
        visible={settleOpen}
        totalCents={tab?.total_cents ?? 0}
        submitting={busy === 'settle'}
        onDismiss={() => (busy === 'settle' ? undefined : setSettleOpen(false))}
        onConfirm={handleSettle}
      />

      <WriteOffTabSheet
        visible={writeOffOpen}
        totalCents={tab?.total_cents ?? 0}
        submitting={busy === 'writeOff'}
        serverReasonError={serverReasonError}
        onDismiss={() => {
          if (busy === 'writeOff') return;
          setServerReasonError(false);
          setWriteOffOpen(false);
        }}
        onConfirm={handleWriteOff}
      />
    </View>
  );
}

function TabDetailBody({ tab }: { tab: OpenTab }) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const now = new Date();
  const stale = isStale(tab, now);
  const table = tab.table_label ? `Table ${tab.table_label}` : 'Unlabelled table';

  return (
    <>
      <Card>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text variant="overline" tone="accent">
              OPEN TAB
            </Text>
            <Text variant="h1" style={{ marginTop: spacing.xs }}>
              {table}
            </Text>
            <Text tone="secondary" style={{ marginTop: spacing.xs }}>
              #{tab.id.slice(0, 8)}
            </Text>
          </View>
          {stale ? (
            <StatusChip status="pending" label={t("today_labels.staleOver4h")} />
          ) : (
            <StatusChip status="in-progress" label={t("labels.open")} />
          )}
        </View>
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          OPENED
        </Text>
        <Text variant="h3" style={{ marginTop: spacing.xs }}>
          {formatTime(tab.opened_at)}
        </Text>
        <Text tone="secondary" variant="caption">
          {elapsedTabLabel(tab.opened_at, now)}
        </Text>
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          TOTALS
        </Text>
        <View style={styles.totalsRow}>
          <Text tone="secondary">{t("inline_text.runningTotal")}</Text>
          <Text variant="bodyStrong">{formatEuros(tab.total_cents)}</Text>
        </View>
        <View style={styles.totalsRow}>
          <Text tone="secondary">Orders</Text>
          <Text>{tab.order_count}</Text>
        </View>
        <View style={styles.totalsRow}>
          <Text tone="secondary">Guests</Text>
          <Text>{tab.guest_count}</Text>
        </View>
      </Card>

    </>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: 120,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  actionBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xl,
    shadowColor: palette.earth,
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
