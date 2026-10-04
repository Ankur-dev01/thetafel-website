import { StyleSheet, View } from 'react-native';

import { Card, Skeleton } from '@/components/composite';
import { spacing } from '@/design-system';

export function ShareSkeleton() {
  return (
    <View style={{ gap: spacing.lg }}>
      <Card>
        <View style={styles.centered}>
          <Skeleton width={240} height={240} radius={20} />
          <View style={{ height: spacing.md }} />
          <Skeleton width="70%" height={14} />
        </View>
      </Card>
      <Card>
        <Skeleton width="40%" height={18} />
        <View style={{ height: spacing.sm }} />
        <Skeleton width="90%" height={14} />
        <View style={{ height: spacing.md }} />
        <Skeleton width="100%" height={44} radius={12} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
});
