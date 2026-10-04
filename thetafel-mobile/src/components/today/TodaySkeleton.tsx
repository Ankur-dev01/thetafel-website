import { StyleSheet, View } from 'react-native';

import { Card, Skeleton, SkeletonListRow } from '@/components/composite';
import { spacing } from '@/design-system';

export function TodaySkeleton() {
  return (
    <View style={{ gap: spacing.lg }}>
      <Skeleton height={200} radius={24} />
      <View style={styles.grid}>
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} style={styles.tile} padding="md">
            <Skeleton width="60%" height={12} />
            <View style={{ height: spacing.sm }} />
            <Skeleton width="50%" height={34} />
            <View style={{ height: spacing.xs }} />
            <Skeleton width="40%" height={12} />
          </Card>
        ))}
      </View>
      <Card padding="none">
        <View style={{ padding: spacing.lg }}>
          <Skeleton width="40%" height={18} />
        </View>
        <SkeletonListRow />
        <SkeletonListRow />
      </Card>
      <Card padding="none">
        <View style={{ padding: spacing.lg }}>
          <Skeleton width="40%" height={18} />
        </View>
        <SkeletonListRow />
        <SkeletonListRow />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 140,
  },
});
