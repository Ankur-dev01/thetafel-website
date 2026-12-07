import { StyleSheet, View, type ViewProps } from 'react-native';

import { fontFamily } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from './Text';

type Tone = 'default' | 'accent' | 'danger' | 'success' | 'neutral' | 'attention' | 'ink';

type Props = ViewProps & {
  count?: number;
  label?: string;
  tone?: Tone;
  dot?: boolean;
  max?: number;
};

// Count bubble (redesign): mono digits in a round bubble — orange by default,
// ochre for attention, ink for neutral emphasis.
export function Badge({ count, label, tone = 'default', dot, max = 99, style, ...rest }: Props) {
  const { semantic } = useTheme();
  const c = (() => {
    switch (tone) {
      case 'danger':
        return { bg: semantic.status.danger, fg: semantic.bg.elevated };
      case 'success':
        return semantic.tone.done;
      case 'neutral':
        return semantic.tone.neutral;
      case 'attention':
        return semantic.tone.attention;
      case 'ink':
        return { bg: semantic.ink.bg, fg: semantic.ink.fg };
      default:
        return { bg: semantic.accent.primary, fg: semantic.accent.onAccent };
    }
  })();
  if (dot) {
    return <View style={[styles.dot, { backgroundColor: c.bg }, style]} accessibilityElementsHidden {...rest} />;
  }
  const text = label ?? (typeof count === 'number' ? (count > max ? `${max}+` : `${count}`) : '');
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }, style]} accessibilityLabel={text} {...rest}>
      <Text style={[styles.text, { color: c.fg }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    minWidth: 26,
    height: 26,
    paddingHorizontal: 7,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  text: { fontSize: 12, lineHeight: 15, fontFamily: fontFamily.monoSemibold },
  dot: { width: 9, height: 9, borderRadius: 5 },
});
