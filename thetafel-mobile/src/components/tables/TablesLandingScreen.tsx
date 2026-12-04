import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Tabs as SegmentedTabs } from '@/components/primitives';
import { ScreenHeader } from '@/components/shell';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { palette, spacing, type Semantic } from '@/design-system';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useTables } from '@/hooks/useTables';
import { useTabs } from '@/hooks/useTabs';
import { useTheme } from '@/hooks/use-theme';
import { useT, formatTime } from '@/i18n';

import { TablesPane } from './TablesPane';
import { TabsPane } from './TabsPane';
import { errorMessage } from '@/lib/apiErrors';

type Segment = 'tables' | 'tabs';

export function TablesLandingScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const tabs = useTabs();
  const tablesHook = useTables();
  const [segment, setSegment] = useState<Segment>('tables');
  // `?segment=tabs` (e.g. Today's open-tabs link, APP-9) opens the tabs list.
  const { segment: segmentParam } = useLocalSearchParams<{ segment?: string }>();
  // Adjust during render when the param changes (no effect needed).
  const [seenParam, setSeenParam] = useState<string | undefined>(undefined);
  if (segmentParam !== seenParam) {
    setSeenParam(segmentParam);
    if (segmentParam === 'tabs' || segmentParam === 'tables') setSegment(segmentParam);
  }
  const bottomInset = useBottomContentInset();

  // Re-stamp `now` whenever a fresh fetch lands so relative-time labels
  // stay in sync. The dep is a sentinel, not a value the body reads.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [tabs.fetchedAt]);
  const activeFetchedAt = segment === 'tables' ? tablesHook.fetchedAt : tabs.fetchedAt;
  const activeRefreshing = segment === 'tables' ? tablesHook.refreshing : tabs.refreshing;
  const activeRefresh = segment === 'tables' ? tablesHook.refresh : tabs.refresh;

  const SEGMENTS = useMemo(
    () => [
      { value: 'tables' as const, label: t('tables.title') },
      { value: 'tabs' as const, label: t('today_labels.openTabsLabel') },
    ],
    [t],
  );

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          eyebrow={t('shell.eyebrow')}
          title={t('tables.title')}
          subtitle={
            activeFetchedAt
              ? `${t('today.subtitle.updated', { time: formatTime(activeFetchedAt) })}${
                  tabs.source === 'fixture' ? t('today.subtitle.devFixture') : ''
                }`
              : undefined
          }
        />
        <View style={styles.pillRow}>
          <SegmentedTabs items={SEGMENTS} value={segment} onChange={setSegment} />
        </View>
      </SafeAreaView>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: bottomInset }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={activeRefreshing}
            onRefresh={activeRefresh}
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {tabs.source === 'fixture' ? <DevFixtureBanner /> : null}

        {segment === 'tabs' ? (
          <TabsPane
            data={tabs.data}
            loading={tabs.loading}
            errorMessage={tabs.error ? errorMessage(tabs.error, t) : null}
            onRetry={tabs.refresh}
            now={now}
          />
        ) : (
          <TablesPane
            tables={tablesHook.data?.tables ?? null}
            onPressOccupied={(tabId) => router.push(`/tables/${tabId}`)}
          />
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (semantic: Semantic) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: semantic.bg.default,
    },
    pillRow: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.md,
    },
    body: {
      padding: spacing.lg,
      paddingBottom: spacing.xxxl,
      gap: spacing.lg,
    },
  });
