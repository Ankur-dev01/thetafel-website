import { StyleSheet, View } from 'react-native';

import { palette, radius, semantic, spacing } from '@/design-system';
import { Button } from '../primitives/Button';
import { Text } from '../primitives/Text';

type Props = {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.iconWrap}>{icon ?? <View style={styles.glyph} />}</View>
      <Text variant="h2" style={styles.title}>
        {title}
      </Text>
      {description ? (
        <Text tone="secondary" style={styles.desc}>
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} style={{ marginTop: spacing.lg }} />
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
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: palette.amberLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  glyph: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: palette.amber,
  },
  title: {
    textAlign: 'center',
  },
  desc: {
    textAlign: 'center',
    maxWidth: 320,
    color: semantic.text.secondary,
  },
});
