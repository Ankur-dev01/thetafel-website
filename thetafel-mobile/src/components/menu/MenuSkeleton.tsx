import { StyleSheet, View } from 'react-native';

import { Card, Skeleton } from '@/components/composite';
import { spacing } from '@/design-system';

export function MenuSkeleton() {
  return (
    <View style={{ gap: spacing.md }}>
      {[0, 1, 2, 3].map((i) => (
        <Card key={i}>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Skeleton width="60%" height={18} />
              <Skeleton width="40%" height={12} />
            </View>
            <Skeleton width={40} height={22} radius={11} />
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
