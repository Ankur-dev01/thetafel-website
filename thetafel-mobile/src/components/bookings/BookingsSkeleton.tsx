import { StyleSheet, View } from 'react-native';

import { Card, Skeleton } from '@/components/composite';
import { spacing } from '@/design-system';

export function BookingsSkeleton() {
  return (
    <View style={{ gap: spacing.lg }}>
      <Card padding="none">
        <View style={styles.pad}>
          <Skeleton width="40%" height={18} />
          <View style={{ height: spacing.sm }} />
          <Skeleton width="60%" height={12} />
        </View>
      </Card>
      {[0, 1, 2, 3].map((i) => (
        <Card key={i}>
          <View style={styles.row}>
            <Skeleton width={44} height={44} radius={22} />
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Skeleton width="65%" height={16} />
              <Skeleton width="40%" height={12} />
            </View>
            <Skeleton width={64} height={22} radius={11} />
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: {
    padding: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
