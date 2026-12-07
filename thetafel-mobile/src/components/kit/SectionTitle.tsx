// Card/section heading (redesign): condensed caps title, optional mono count
// bubble, optional round arrow button that opens the full list.

import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { spacing } from '@/design-system';
import { Badge } from '@/components/primitives/Badge';
import { IconButton } from '@/components/primitives/IconButton';
import { Text } from '@/components/primitives/Text';

type Props = {
  title: string;
  count?: number | null;
  /** Text count label (e.g. "3 today") shown instead of a bubble. */
  countLabel?: string | null;
  onSeeAll?: () => void;
  seeAllLabel?: string;
  trailing?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function SectionTitle({ title, count, countLabel, onSeeAll, seeAllLabel, trailing, style }: Props) {
  return (
    <View style={[styles.row, style]}>
      <View style={styles.titleCol}>
        <View style={styles.titleRow}>
          <Text variant="h2" style={{ flexShrink: 1 }} numberOfLines={2}>
            {title}
          </Text>
          {typeof count === 'number' ? <Badge count={count} tone="neutral" style={{ alignSelf: 'center' }} /> : null}
        </View>
        {countLabel ? (
          <Text tone="muted" variant="numS" numberOfLines={1} style={{ marginTop: 2 }}>
            {countLabel}
          </Text>
        ) : null}
      </View>
      {trailing}
      {onSeeAll ? (
        <IconButton icon="arrow" variant="filled" size={44} accessibilityLabel={seeAllLabel ?? title} onPress={onSeeAll} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  titleCol: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
