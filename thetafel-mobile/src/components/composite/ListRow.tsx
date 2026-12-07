import { View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Icon } from '@/components/kit/Icon';
import { PressableScale } from '@/components/kit/PressableScale';
import { Text } from '../primitives/Text';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  subtitle?: string;
  meta?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  /** Show a chevron when the row navigates (default: when pressable and no trailing). */
  chevron?: boolean;
  style?: StyleProp<ViewStyle>;
};

// List row (redesign): a rounded row; pressable rows spring and tint.
export function ListRow({ title, subtitle, meta, leading, trailing, chevron, onPress, disabled, style, ...rest }: Props) {
  const { semantic } = useTheme();
  const showChevron = chevron ?? (!!onPress && !trailing);
  const content = (
    <>
      {leading ? <View style={{ alignItems: 'center', justifyContent: 'center' }}>{leading}</View> : null}
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? (
          <Text tone="muted" variant="caption" style={{ marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {meta ? (
        <Text tone="muted" variant="numS" style={{ marginRight: spacing.xs }}>
          {meta}
        </Text>
      ) : null}
      {trailing ? <View>{trailing}</View> : null}
      {showChevron ? <Icon name="chevR" size={18} color={semantic.text.muted} /> : null}
    </>
  );
  const rowStyle: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderRadius: radius.row,
    gap: spacing.md,
    minHeight: 60,
  };
  if (!onPress) return <View style={[rowStyle, style]}>{content}</View>;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      scaleTo={0.985}
      style={({ pressed }) => [rowStyle, pressed && { backgroundColor: semantic.bg.muted }, style]}
      {...rest}>
      {content}
    </PressableScale>
  );
}
