// Mono time in a soft rounded square — the leading block of booking/order
// rows on the web dashboard ("18:30" on cream inside a white row).

import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { fontFamily } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from '@/components/primitives/Text';

export function TimeTile({ time, dim, style }: { time: string; dim?: boolean; style?: StyleProp<ViewStyle> }) {
  const { semantic } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: semantic.bg.default }, style]}>
      <Text style={[styles.text, { color: dim ? semantic.text.muted : semantic.text.primary }]}>{time}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { minWidth: 64, height: 52, paddingHorizontal: 8, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: fontFamily.monoMedium, fontSize: 17, lineHeight: 22, letterSpacing: -0.3 },
});
