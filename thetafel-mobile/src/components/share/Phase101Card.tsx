import { StyleSheet } from 'react-native';
import { useMemo } from 'react';

import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

// Honest callout — venue QR ships in Phase 10, per-table QR is deferred.
export function Phase101Card() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <Card style={styles.card}>
      <Text variant="overline" tone="muted">
        COMING IN PHASE 10.1
      </Text>
      <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
        Per-table QR sharing is coming next. It needs a dashboard-tier
        endpoint for the tables + QR tokens; the venue QR above already
        covers guests scanning a printed poster at the entrance.
      </Text>
    </Card>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  card: {
    borderStyle: 'dashed' as const,
    borderWidth: 1,
    borderColor: semantic.border.default,
    backgroundColor: semantic.bg.muted,
  },
});
