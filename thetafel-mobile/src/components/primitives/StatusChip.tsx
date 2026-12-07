import { StyleSheet, View, type ViewProps } from 'react-native';

import { fontFamily, type ToneName } from '@/design-system';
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

// Redesign colour language: yellow = needs attention, orange = in progress,
// sage = done/ok, danger tint = cancelled, neutral = closed / no-show.
function toneForStatus(status: Status): ToneName {
  switch (status) {
    case 'pending':
      return 'attention';
    case 'in-progress':
      return 'progress';
    case 'confirmed':
    case 'seated':
    case 'ready':
      return 'done';
    case 'cancelled':
      return 'danger';
    case 'completed':
    case 'closed':
    case 'no-show':
    default:
      return 'neutral';
  }
}

export function StatusChip({ status, label, style, ...rest }: Props) {
  const { semantic } = useTheme();
  const { t } = useT();
  const c = semantic.tone[toneForStatus(status)];
  const text = label ?? t(LABEL_KEY[status]);
  return (
    <View accessibilityRole="text" style={[styles.chip, { backgroundColor: c.bg }, style]} {...rest}>
      <Text style={[styles.text, { color: c.fg }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 11,
    height: 28,
    justifyContent: 'center',
    borderRadius: 999,
  },
  text: { fontFamily: fontFamily.bodyMedium, fontSize: 13, lineHeight: 17 },
});
