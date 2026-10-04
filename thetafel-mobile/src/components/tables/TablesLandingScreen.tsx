import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Tabs as SegmentedTabs } from '@/components/primitives';
import { ScreenHeader } from '@/components/shell';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { palette, semantic, spacing } from '@/design-system';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useTabs } from '@/hooks/useTabs';

import { TablesPane } from './TablesPane';
import { TabsPane } from './TabsPane';

const SEGMENTS = [
  { value: 'tables', label: 'Tables' },
  { value: 'tabs', label: 'Open tabs' },
] as const;

type Segment = (typeof SEGMENTS)[number]['value'];

export function TablesLandingScreen() {
  const tabs = useTabs();
  const [segment, setSegment] = useState<Segment>('tabs');
  const bottomInset = useBottomContentInset();

  const now = useMemo(() => new Date(), [tabs.fetchedAt]);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          eyebrow="THE TAFEL · FLOOR"
          title="Tables"
          subtitle={
            tabs.fetchedAt
              ? `Updated ${tabs.fetchedAt.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}${tabs.source === 'fixture' ? ' · dev fixture' : ' · polling every 30s'}`
              : 'Open tabs and the floor at a glance.'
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
            refreshing={tabs.refreshing}
            onRefresh={tabs.refresh}
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {tabs.source === 'fixture' ? <DevFixtureBanner /> : null}

        {segment === 'tabs' ? (
          <TabsPane
            data={tabs.data}
            loading={tabs.loading}
            errorMessage={tabs.error?.message ?? null}
            onRetry={tabs.refresh}
            now={now}
          />
        ) : (
          <TablesPane tabs={tabs.data?.tabs ?? null} now={now} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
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
