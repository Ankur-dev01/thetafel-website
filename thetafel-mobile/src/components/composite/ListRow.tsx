import { useMemo } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from '../primitives/Text';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  subtitle?: string;
  meta?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function ListRow({
  title,
  subtitle,
  meta,
  leading,
  trailing,
  onPress,
  disabled,
  style,
  ...rest
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const Wrapper = onPress ? Pressable : View;
  return (
    <Wrapper
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      android_ripple={onPress ? { color: 'rgba(30,21,8,0.05)' } : undefined}
      style={({ pressed }: { pressed?: boolean } = {}) => [
        styles.row,
        pressed && { backgroundColor: semantic.bg.muted },
        style,
      ]}
      {...rest}>
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <View style={styles.body}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? (
          <Text tone="secondary" variant="caption" style={{ marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {meta ? (
        <Text tone="muted" variant="caption" style={{ marginRight: spacing.sm }}>
          {meta}
        </Text>
      ) : null}
      {trailing ? <View>{trailing}</View> : null}
    </Wrapper>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    gap: spacing.md,
    minHeight: 56,
    backgroundColor: 'transparent',
  },
  leading: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
  },
});
