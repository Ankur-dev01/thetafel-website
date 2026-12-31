import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TafelApiError } from '@/api';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Card, ErrorState, useToast } from '@/components/composite';
import { Icon } from '@/components/kit';
import { Button, StatusChip, Text } from '@/components/primitives';
import { fontFamily, motion, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useTabDetail } from '@/hooks/useTabDetail';
import { formatEuros, formatTime } from '@/lib/format';
import { elapsedTabLabel, isStale } from '@/lib/tabs/state';
import type { TabDetailPayload, TabOrder } from '@/lib/tabs/types';
import { localisedName } from '@/lib/localisedName';
import { useT } from '@/i18n';
import { orderErrorKey } from '@/lib/orders/errors';

import { SettleTabSheet } from './SettleTabSheet';
import { TabActionsSheet } from './TabActionsSheet';
import { TabsSkeleton } from './TabsSkeleton';
import { WriteOffTabSheet } from './WriteOffTabSheet';
import { errorMessage } from '@/lib/apiErrors';

export function TabDetailScreen() {
  const safeBottom = useSafeAreaInsets();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const tabs = useTabDetail(id);
  const toast = useToast();
  const { t } = useT();

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('tables.tabDetailTitle') });
  }, [navigation, t]);

  const tab = tabs.data?.tab ?? null;
  const isOpen = tab?.status === 'open';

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
      toast.show(t('perm_toasts.closeTab'), 'error');
      return;
    }
    // Friendly NL/EN fallback, never the raw server code (APP-9).
    toast.show(t(orderErrorKey(err)), 'error');
  }

  async function handleSettle() {
    if (!tab) return;
    setBusy('settle');
    const result = await tabs.settle();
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
    const result = await tabs.writeOff(reason);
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
            tintColor={semantic.accent.primary}
            colors={[semantic.accent.primary]}
            progressBackgroundColor={semantic.bg.elevated}
          />
        }>
        {tabs.loading && !tabs.data ? (
          <TabsSkeleton />
        ) : tabs.error && !tabs.data && tabs.error.status !== 404 ? (
          <Card>
            <ErrorState
              title={t("errors_detail.tabLoad")}
              message={errorMessage(tabs.error, t)}
              onRetry={tabs.refresh}
            />
          </Card>
        ) : !tab || !tabs.data ? (
          <Card>
            <ErrorState
              title={t("errors_detail.tabNotFound")}
              message={t('tabs_ui.notFoundBody')}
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
          <TabDetailBody detail={tabs.data} />
        )}
      </ScrollView>

      {tab && isOpen ? (
        <View style={[styles.actionBar, { bottom: safeBottom.bottom + spacing.lg }]}>
          <Button
            label={t("tabs_fields.closeTab")}
            variant="ink"
            icon="check"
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

function TabDetailBody({ detail }: { detail: TabDetailPayload }) {
  const { t, i18n } = useT();
  const { semantic, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { tab, orders } = detail;
  const now = new Date();
  const isOpen = tab.status === 'open';
  const stale = isOpen && isStale(tab, now);
  const table = tab.table_label ? t('tabs_ui.table', { label: tab.table_label }) : t('tabs_ui.unlabelled');
  // Cancelled orders are listed but are not on the bill.
  const billed = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded');
  const cancelled = orders.filter((o) => o.status === 'cancelled' || o.status === 'refunded');
  const itemCount = billed.reduce(
    (sum, o) => sum + o.items.reduce((n, i) => n + i.quantity, 0),
    0,
  );

  let closedLine: string | null = null;
  if (!isOpen) {
    const how =
      tab.settlement === 'written_off'
        ? t('tabs_ui.writtenOff')
        : tab.settlement === 'paid_at_table'
          ? t('tabs_ui.paidAtTable')
          : t('status_chip.closed');
    closedLine = tab.closed_at ? `${how} · ${formatTime(tab.closed_at)}` : how;
  }

  return (
    <>
      <Animated.View
        entering={FadeInDown.duration(motion.enter)}
        style={[styles.hero, isDark && styles.heroDarkEdge]}>
        <View style={styles.heroTop}>
          <Text style={styles.heroEyebrow}>
            {isOpen ? t('tabs_ui.openTab') : t('tabs_ui.closedTab')}
          </Text>
          {!isOpen ? (
            <StatusChip status="closed" label={t('status_chip.closed')} />
          ) : stale ? (
            <StatusChip status="pending" label={t('today_labels.staleOver4h')} />
          ) : (
            <StatusChip status="in-progress" label={t('labels.open')} />
          )}
        </View>
        <Text variant="displayL" style={{ color: '#fff6ec' }} numberOfLines={2}>
          {table}
        </Text>
        <Text style={styles.heroId}>#{tab.id.slice(0, 8)}</Text>
        {closedLine ? <Text style={styles.heroClosed}>{closedLine}</Text> : null}
        {tab.settlement === 'written_off' && tab.write_off_reason ? (
          <Text style={styles.heroClosed}>
            {t('tabs_ui.writeOffReason', { reason: tab.write_off_reason })}
          </Text>
        ) : null}
        <View style={styles.heroTotal}>
          <Text style={styles.heroTotalLabel}>
            {isOpen ? t('inline_text.runningTotal') : t('tabs_ui.total')}
          </Text>
          <Text variant="numL" style={{ color: '#fff6ec', fontSize: 34, lineHeight: 40 }}>
            {formatEuros(tab.total_cents)}
          </Text>
        </View>
      </Animated.View>

      <View style={styles.twoUp}>
        <Card style={styles.half}>
          <View style={styles.label}>
            <Icon name="clock" size={16} color={semantic.text.muted} />
            <Text variant="overline" tone="muted">{t('tabs_ui.opened')}</Text>
          </View>
          <Text variant="numL" style={{ marginTop: spacing.sm }}>
            {formatTime(tab.opened_at)}
          </Text>
          {isOpen ? (
            <Text tone="muted" variant="caption">
              {elapsedTabLabel(tab.opened_at, now, i18n.language)}
            </Text>
          ) : null}
        </Card>
        <Card style={styles.half}>
          <View style={styles.label}>
            <Icon name="orders" size={16} color={semantic.text.muted} />
            <Text variant="overline" tone="muted">{t('tabs_ui.totals')}</Text>
          </View>
          <View style={styles.totalsRow}>
            <Text tone="secondary">{t('tabs_ui.orders')}</Text>
            <Text variant="num">{billed.length}</Text>
          </View>
          <View style={styles.totalsRow}>
            <Text tone="secondary">{t('tabs_ui.itemsLabel')}</Text>
            <Text variant="num">{itemCount}</Text>
          </View>
        </Card>
      </View>

      <Card>
        <Text variant="overline" tone="muted">{t('tabs_ui.onTheBill')}</Text>
        {billed.length === 0 ? (
          <Text tone="muted" style={{ marginTop: spacing.sm }}>
            {t('tabs_ui.noOrdersYet')}
          </Text>
        ) : (
          <View style={{ marginTop: spacing.sm, gap: spacing.lg }}>
            {billed.map((order) => (
              <TabOrderBlock key={order.id} order={order} language={i18n.language} />
            ))}
          </View>
        )}
      </Card>

      {cancelled.length > 0 ? (
        <Card>
          <Text variant="overline" tone="muted">{t('tabs_ui.cancelledOrders')}</Text>
          <View style={{ marginTop: spacing.sm, gap: spacing.lg, opacity: 0.6 }}>
            {cancelled.map((order) => (
              <TabOrderBlock key={order.id} order={order} language={i18n.language} />
            ))}
          </View>
        </Card>
      ) : null}
    </>
  );
}

function TabOrderBlock({ order, language }: { order: TabOrder; language: string }) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <View style={{ gap: spacing.xs }}>
      <View style={styles.orderHead}>
        <Text variant="bodyStrong" style={{ flex: 1 }}>
          {t('tabs_ui.orderAt', { ref: order.order_ref, time: formatTime(order.created_at) })}
        </Text>
        <Text variant="num">{formatEuros(order.total_cents)}</Text>
      </View>
      {order.items.length === 0 ? (
        <Text tone="muted" variant="caption">{t('order_labels.noItems')}</Text>
      ) : (
        order.items.map((item) => (
          <View key={item.id} style={styles.itemRow}>
            <Text variant="numS" tone="secondary" style={styles.itemQty}>
              {item.quantity}×
            </Text>
            <View style={{ flex: 1 }}>
              <Text>{localisedName(item.name_snapshot, item.name_en, language)}</Text>
              {item.item_notes?.trim() ? (
                <Text tone="accent" variant="caption">
                  {t('order_labels.itemNote', { note: item.item_notes.trim() })}
                </Text>
              ) : null}
            </View>
            <Text variant="numS" tone="secondary">{formatEuros(item.line_total_cents)}</Text>
          </View>
        ))
      )}
      {order.guest_note?.trim() ? (
        <Text tone="secondary" variant="caption">
          {t('tabs_ui.guestNote', { note: order.guest_note.trim() })}
        </Text>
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
    paddingBottom: 140,
    gap: spacing.md,
  },
  hero: {
    borderRadius: radius.block,
    backgroundColor: '#101010',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  heroDarkEdge: {
    borderWidth: 1,
    borderColor: 'rgba(255,246,236,0.08)',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  heroEyebrow: {
    color: '#ff8d34',
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  heroId: {
    color: 'rgba(255,246,236,0.55)',
    fontFamily: fontFamily.mono,
    fontSize: 13,
  },
  heroClosed: {
    color: 'rgba(255,246,236,0.8)',
    fontFamily: fontFamily.body,
    fontSize: 14,
  },
  orderHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  itemQty: {
    minWidth: 28,
  },
  heroTotal: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,246,236,0.12)',
  },
  heroTotalLabel: {
    color: 'rgba(255,246,236,0.66)',
    fontFamily: fontFamily.body,
    fontSize: 13,
  },
  twoUp: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  half: {
    flex: 1,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  actionBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xl,
  },
});
