// Notice (redesign): an inline callout inside sheets and forms. One colour
// pair per meaning, a small drawn icon, and plain text. Text colour always
// follows the tone so it stays readable on the ochre block in dark mode.

import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/kit/Icon';
import { Text } from '@/components/primitives/Text';
import { radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

type Tone = 'attention' | 'danger' | 'info' | 'done';

type Props = {
  tone?: Tone;
  icon?: IconName;
  title?: string;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

const DEFAULT_ICON: Record<Tone, IconName> = {
  attention: 'alert',
  danger: 'alert',
  info: 'note',
  done: 'check',
};

export function Notice({ tone = 'attention', icon, title, children, style }: Props) {
  const { semantic } = useTheme();
  const c =
    tone === 'info'
      ? { bg: semantic.bg.muted, fg: semantic.text.primary }
      : tone === 'danger'
        ? semantic.tone.danger
        : tone === 'done'
          ? semantic.tone.done
          : semantic.tone.attention;
  return (
    <View style={[styles.wrap, { backgroundColor: c.bg }, style]}>
      <Icon name={icon ?? DEFAULT_ICON[tone]} size={18} color={c.fg} strokeWidth={2} />
      <View style={styles.body}>
        {title ? (
          <Text variant="bodyStrong" style={{ color: c.fg }}>
            {title}
          </Text>
        ) : null}
        {typeof children === 'string' ? (
          <Text variant="caption" style={{ color: c.fg, opacity: title ? 0.85 : 1 }}>
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.row - 4,
  },
  body: { flex: 1, gap: 2 },
});
