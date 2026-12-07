import { StyleSheet, View } from 'react-native';

import { Card, Skeleton } from '@/components/composite';
import { spacing } from '@/design-system';

export function OrdersSkeleton() {
  return (
    <View style={{ gap: spacing.lg }}>
      {[0, 1, 2].map((i) => (
        <Card key={i}>
          <View style={styles.header}>
            <Skeleton width={44} height={44} radius={22} />
            <Skeleton width="30%" height={20} style={{ flex: 1 }} />
            <Skeleton width={84} height={28} radius={14} />
          </View>
          <View style={{ height: spacing.sm }} />
          <Skeleton width="55%" height={12} />
          <View style={{ height: spacing.md }} />
          <View style={styles.row}>
            <Skeleton width="25%" height={14} />
            <Skeleton width="25%" height={14} />
            <Skeleton width="25%" height={14} />
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
});
