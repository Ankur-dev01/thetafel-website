import { StyleSheet, View } from 'react-native';

import { Card, EmptyState } from '@/components/composite';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';

import { CardHead, SectionLabel } from './CardHead';
import { MetricCard } from './MetricCard';
import { RankedBars } from './MiniBars';
import {
  LEAD_BUCKETS,
  PARTY_BUCKETS,
  type Patterns,
} from '@/types/analytics';

type Props = {
  patterns: Patterns;
};

const PARTY_FIXED: Partial<Record<(typeof PARTY_BUCKETS)[number], string>> = {
  '7_8': '7–8',
  '9_plus': '9+',
};

export function PatternsCard({ patterns }: Props) {
  const { t } = useT();
  const { current, previous, lead, party } = patterns;
  const partyLabel = (k: (typeof PARTY_BUCKETS)[number]) =>
    k === '1' ? t('analytics_cards.solo') : k === '2' ? t('analytics_cards.pair') : PARTY_FIXED[k] ?? k;
  const delta = (cur: number | null, old: number | null): string | undefined => {
    if (cur === null || old === null) return undefined;
    const d = (cur - old) * 100;
    const sign = d > 0 ? '+' : '';
    return t('analytics_cards.delta', {
      value: `${sign}${d.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}`,
    });
  };
  if (current.total === 0) {
    return (
      <Card>
        <CardHead icon="insights" title={t('analytics_cards.patterns')} />
        <EmptyState title={t("empty.noBookings")} description={t("empty.noBookingsDesc")} />
      </Card>
    );
  }

  return (
    <Card>
      <CardHead icon="insights" title={t('analytics_cards.patterns')} />

      <SectionLabel>{t('inline_text.leadTime')}</SectionLabel>
      <RankedBars
        rows={LEAD_BUCKETS.map((k) => ({ label: t(`analytics_cards.lead.${k}`), value: lead[k] }))}
      />

      <SectionLabel style={{ marginTop: spacing.lg }}>{t('inline_text.partySize')}</SectionLabel>
      <RankedBars
        rows={PARTY_BUCKETS.map((k) => ({ label: partyLabel(k), value: party[k] }))}
      />

      <View style={styles.rates}>
        <MetricCard
          metrics={[
            {
              label: t('analytics_patterns.cancellationRate'),
              value: percent(current.cancellationRate),
              note: previous
                ? delta(current.cancellationRate, previous.cancellationRate)
                : undefined,
            },
            {
              label: t('analytics_patterns.noShowRate'),
              value: percent(current.noShowRate),
              note: previous
                ? delta(current.noShowRate, previous.noShowRate)
                : undefined,
            },
          ]}
        />
      </View>
    </Card>
  );
}

function percent(v: number | null): string {
  if (v === null) return '—';
  return `${(v * 100).toLocaleString('nl-NL', { maximumFractionDigits: 1 })}%`;
}

const styles = StyleSheet.create({
  rates: { marginTop: spacing.lg },
});
