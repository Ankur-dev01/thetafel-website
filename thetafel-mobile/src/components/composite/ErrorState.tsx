import { StyleSheet, View } from 'react-native';

import { palette, radius, spacing } from '@/design-system';
import { useT } from '@/i18n';
import { Button } from '../primitives/Button';
import { Text } from '../primitives/Text';

type Props = {
  title?: string;
  message?: string;
  onRetry?: () => void;
  variant?: 'error' | 'offline';
};

export function ErrorState({
  title,
  message,
  onRetry,
  variant = 'error',
}: Props) {
  const { t } = useT();
  const resolvedTitle =
    title ?? (variant === 'offline' ? "You're offline" : 'Something went wrong');
  const resolvedMessage =
    message ??
    (variant === 'offline'
      ? 'Reconnect to load the latest data.'
      : 'Please try again. If the problem persists, contact support.');
  return (
    <View style={styles.wrap}>
      <View style={styles.iconWrap}>
        <Text tone="inverse" style={styles.glyph}>
          !
        </Text>
      </View>
      <Text variant="h2" style={styles.title}>
        {resolvedTitle}
      </Text>
      <Text tone="secondary" style={styles.desc}>
        {resolvedMessage}
      </Text>
      {onRetry ? (
        <Button
          label={t("labels.retryLabel")}
          variant="secondary"
          onPress={onRetry}
          style={{ marginTop: spacing.lg }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: palette.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  glyph: {
    fontSize: 28,
    lineHeight: 32,
    color: palette.cream,
    fontFamily: 'Jost_700Bold',
  },
  title: {
    textAlign: 'center',
  },
  desc: {
    textAlign: 'center',
    maxWidth: 320,
  },
});
