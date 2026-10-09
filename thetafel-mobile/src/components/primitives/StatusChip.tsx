import { useMemo } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { palette, radius, spacing, typography, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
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
  /** Override label. Translates automatically from the status key when omitted. */
  label?: string;
};

const LABEL_KEY: Record<Status, string> = {
  pending: 'status_chip.pending',
  confirmed: 'status_chip.confirmed',
  seated: 'status_chip.seated',
  'in-progress': 'status_chip.inProgress',
  ready: 'status_chip.ready',
  completed: 'status_chip.completed',
  closed: 'status_chip.closed',
  cancelled: 'status_chip.cancelled',
  'no-show': 'status_chip.noShow',
};

function styleForStatus(
  semantic: Semantic,
  status: Status,
): { bg: string; fg: string } {
  switch (status) {
    case 'pending':
      return { bg: palette.amberLight, fg: palette.amberDark };
    case 'confirmed':
      return { bg: '#e6efd8', fg: semantic.status.success };
    case 'seated':
      return { bg: palette.warm2, fg: palette.earth };
    case 'in-progress':
      return { bg: palette.amberLight, fg: palette.amberDark };
    case 'ready':
      return { bg: palette.amber, fg: palette.cream };
    case 'completed':
    case 'closed':
      return { bg: palette.warm, fg: palette.earthMid };
    case 'cancelled':
      return { bg: '#f4dcd4', fg: semantic.status.danger };
    case 'no-show':
    default:
      return { bg: '#efe6dc', fg: palette.stone };
  }
}

export function StatusChip({ status, label, style, ...rest }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const s = styleForStatus(semantic, status);
  const text = label ?? t(LABEL_KEY[status]);
  return (
    <View
      accessibilityRole="text"
      style={[styles.chip, { backgroundColor: s.bg }, style]}
      {...rest}>
      <Text style={[typography.overline, { color: s.fg }]}>{text}</Text>
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
});
