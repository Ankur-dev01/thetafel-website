import { StyleSheet, View } from 'react-native';

import { Card, Skeleton } from '@/components/composite';
import { spacing } from '@/design-system';

export function TabsSkeleton() {
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={styles.tilesRow}>
        {[0, 1, 2].map((i) => (
          <Card key={i} style={styles.tile} padding="md">
            <Skeleton width="60%" height={12} />
            <View style={{ height: spacing.sm }} />
            <Skeleton width="50%" height={30} />
          </Card>
        ))}
      </View>
      {[0, 1, 2].map((i) => (
        <Card key={i}>
          <View style={styles.headerRow}>
            <Skeleton width="30%" height={18} />
            <Skeleton width={64} height={22} radius={11} />
          </View>
          <View style={{ height: spacing.sm }} />
          <Skeleton width="45%" height={12} />
          <View style={{ height: spacing.md }} />
          <View style={styles.metaRow}>
            <Skeleton width="20%" height={14} />
            <Skeleton width="20%" height={14} />
            <Skeleton width="20%" height={14} />
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tilesRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  tile: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
});
