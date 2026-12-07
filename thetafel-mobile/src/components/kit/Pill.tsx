// Pill (redesign): statuses, counts and meta, one colour pair per meaning —
// attention (ochre) · progress (orange) · done (sage) · danger · soft (orange
// tint) · neutral · peach · ink. `num` switches to the mono face for times,
// prices and counts. Mirrors components/dashboard/kit/Pill.tsx on the web.

import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { fontFamily, type ToneName } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from '@/components/primitives/Text';

import { Icon, type IconName } from './Icon';

export type PillTone = ToneName | 'ink' | 'onShell';

type Props = {
  tone?: PillTone;
  num?: boolean;
  icon?: IconName;
  dot?: string;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

export function Pill({ tone = 'neutral', num, icon, dot, size = 'md', style, children }: Props) {
  const { semantic } = useTheme();
  const c =
    tone === 'ink'
      ? { bg: semantic.ink.bg, fg: semantic.ink.fg }
      : tone === 'onShell'
        ? { bg: semantic.shell.raised, fg: semantic.shell.fg }
        : semantic.tone[tone];
  const sm = size === 'sm';
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: c.bg, paddingHorizontal: sm ? 9 : 12, height: sm ? 24 : 30 },
        style,
      ]}>
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      {icon ? <Icon name={icon} size={sm ? 13 : 15} color={c.fg} strokeWidth={2} /> : null}
      <Text
        numberOfLines={1}
        style={{
          color: c.fg,
          fontFamily: num ? fontFamily.monoMedium : fontFamily.bodyMedium,
          fontSize: sm ? 12 : 13,
          lineHeight: sm ? 15 : 17,
        }}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderRadius: 999,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
