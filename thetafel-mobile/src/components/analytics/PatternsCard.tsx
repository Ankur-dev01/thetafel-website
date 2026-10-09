import { StyleSheet, View } from 'react-native';

import { Card, EmptyState } from '@/components/composite';
import { Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';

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

const LEAD_LABELS: Record<(typeof LEAD_BUCKETS)[number], string> = {
  same_day: 'Same day',
  d1_2: '1–2 days',
  d3_7: '3–7 days',
  d8_30: '8–30 days',
  d30_plus: '30+ days',
};

const PARTY_LABELS: Record<(typeof PARTY_BUCKETS)[number], string> = {
  '1': 'Solo',
  '2': 'Pair',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7_8': '7–8',
  '9_plus': '9+',
};

export function PatternsCard({ patterns }: Props) {
  const { t } = useT();
  const { current, previous, lead, party } = patterns;
  if (current.total === 0) {
    return (
      <Card>
        <Text variant="h3" style={styles.title}>
          Booking patterns
        </Text>
        <EmptyState title={t("empty.noBookings")} description={t("empty.noBookingsDesc")} />
      </Card>
    );
  }

  return (
    <Card>
      <Text variant="h3" style={styles.title}>
        Booking patterns
      </Text>

      <Text style={styles.section}>{t("inline_text.leadTime")}</Text>
      <RankedBars
        rows={LEAD_BUCKETS.map((k) => ({ label: LEAD_LABELS[k], value: lead[k] }))}
      />

      <Text style={[styles.section, { marginTop: spacing.lg }]}>{t("inline_text.partySize")}</Text>
      <RankedBars
        rows={PARTY_BUCKETS.map((k) => ({ label: PARTY_LABELS[k], value: party[k] }))}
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

function delta(cur: number | null, old: number | null): string | undefined {
  if (cur === null || old === null) return undefined;
  const d = (cur - old) * 100;
  const sign = d > 0 ? '+' : '';
  return `${sign}${d.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} pts vs prev.`;
}

const styles = StyleSheet.create({
  title: { marginBottom: spacing.md },
  section: {
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
  },
  rates: { marginTop: spacing.lg },
});
