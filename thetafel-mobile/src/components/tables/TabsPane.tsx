import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, ErrorState } from '@/components/composite';
import { SectionTitle } from '@/components/kit';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';
import { matchesTabFilter } from '@/lib/tabs/state';
import type { OpenTab, TabFilterKey, TabsPayload, TabsTotals } from '@/lib/tabs/types';

import { EmptyTabs } from './EmptyTabs';
import { TabCard } from './TabCard';
import { TabFilterChips } from './TabFilterChips';
import { TabsSkeleton } from './TabsSkeleton';
import { TabsStatTiles } from './TabsStatTiles';

type Props = {
  data: TabsPayload | null;
  loading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  now: Date;
};

export function TabsPane({ data, loading, errorMessage, onRetry, now }: Props) {
  const { t, i18n } = useT();
  const locale: 'nl' | 'en' = i18n.language?.startsWith('en') ? 'en' : 'nl';
  const [filter, setFilter] = useState<TabFilterKey>('all');

  const counts = useMemo<Record<TabFilterKey, number>>(() => {
    if (!data) return { all: 0, stale: 0 };
    let stale = 0;
    for (const t of data.tabs) if (matchesTabFilter(t, 'stale', now)) stale += 1;
    return { all: data.tabs.length, stale };
  }, [data, now]);

  const visible = useMemo<OpenTab[]>(() => {
    if (!data) return [];
    return data.tabs.filter((t) => matchesTabFilter(t, filter, now));
  }, [data, filter, now]);

  if (loading && !data) return <TabsSkeleton />;
  if (errorMessage) {
    return (
      <Card>
        <ErrorState
          title={t("errors_detail.tabs")}
          message={errorMessage}
          onRetry={onRetry}
        />
      </Card>
    );
  }
  if (!data) return null;

  const totals: TabsTotals = data.totals;

  return (
    <View style={{ gap: spacing.md }}>
      <TabsStatTiles totals={totals} />
      <TabFilterChips value={filter} onChange={setFilter} counts={counts} locale={locale} />

      {visible.length === 0 ? (
        <EmptyTabs
          title={filter === 'stale' ? t('tabs_ui.noStaleTitle') : t('tabs_ui.noOpenTitle')}
          description={filter === 'stale' ? t('tabs_ui.noStaleBody') : t('tabs_ui.noOpenBody')}
        />
      ) : (
        <>
          <View style={styles.sectionHeader}>
            <SectionTitle title={t('tabs_ui.open')} count={visible.length} />
          </View>
          {visible.map((tab) => (
            <TabCard
              key={tab.id}
              tab={tab}
              now={now}
              onPress={() => router.push(`/tables/${tab.id}`)}
            />
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    paddingHorizontal: spacing.xs,
  },
});
