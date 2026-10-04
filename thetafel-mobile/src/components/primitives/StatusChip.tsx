import { StyleSheet, View, type ViewProps } from 'react-native';

import { palette, radius, semantic, spacing, typography } from '@/design-system';
import { Text } from './Text';

// Aligns with dashboard booking/order statuses.
export type Status =
  | 'pending'
  | 'confirmed'
  | 'seated'
  | 'in-progress'
  | 'ready'
  | 'completed'
  | 'closed'
  | 'cancelled'
  | 'no-show';

type Props = ViewProps & {
  status: Status;
  label?: string;
};

const styleFor: Record<Status, { bg: string; fg: string; label: string }> = {
  pending: { bg: palette.amberLight, fg: palette.amberDark, label: 'Pending' },
  confirmed: { bg: '#e6efd8', fg: semantic.status.success, label: 'Confirmed' },
  seated: { bg: palette.warm2, fg: palette.earth, label: 'Seated' },
  'in-progress': { bg: palette.amberLight, fg: palette.amberDark, label: 'In progress' },
  ready: { bg: palette.amber, fg: palette.cream, label: 'Ready' },
  completed: { bg: palette.warm, fg: palette.earthMid, label: 'Completed' },
  closed: { bg: palette.warm, fg: palette.earthMid, label: 'Closed' },
  cancelled: { bg: '#f4dcd4', fg: semantic.status.danger, label: 'Cancelled' },
  'no-show': { bg: '#efe6dc', fg: palette.stone, label: 'No-show' },
};

export function StatusChip({ status, label, style, ...rest }: Props) {
  const s = styleFor[status];
  return (
    <View
      accessibilityRole="text"
      style={[styles.chip, { backgroundColor: s.bg }, style]}
      {...rest}>
      <Text style={[typography.overline, { color: s.fg }]}>
        {label ?? s.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
});
