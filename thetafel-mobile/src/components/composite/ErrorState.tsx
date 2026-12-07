import { StyleSheet, View } from 'react-native';

import { spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { Icon } from '@/components/kit/Icon';
import { Button } from '../primitives/Button';
import { Text } from '../primitives/Text';

type Props = {
  title?: string;
  message?: string;
  onRetry?: () => void;
  variant?: 'error' | 'offline';
};

// Error state (redesign): danger-tint disc with the drawn alert (or offline)
// mark, caps title, ink retry pill. Default copy is translated (it was
// hard-coded English).
export function ErrorState({ title, message, onRetry, variant = 'error' }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const offline = variant === 'offline';
  return (
    <View style={styles.wrap}>
      <View style={[styles.disc, { backgroundColor: offline ? semantic.tone.attention.bg : semantic.tone.danger.bg }]}>
        <Icon
          name={offline ? 'wifiOff' : 'alert'}
          size={28}
          color={offline ? semantic.tone.attention.fg : semantic.tone.danger.fg}
          strokeWidth={1.9}
        />
      </View>
      <Text variant="h2" style={styles.center}>
        {title ?? t(offline ? 'errors_state.offlineTitle' : 'errors_state.genericTitle')}
      </Text>
      <Text tone="muted" style={[styles.center, { maxWidth: 320 }]}>
        {message ?? t(offline ? 'errors_state.offlineBody' : 'errors_state.genericBody')}
      </Text>
      {onRetry ? (
        <Button label={t('labels.retryLabel')} variant="ink" icon="refresh" onPress={onRetry} style={{ marginTop: spacing.base }} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', padding: spacing.xl, gap: spacing.sm },
  disc: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  center: { textAlign: 'center' },
});
