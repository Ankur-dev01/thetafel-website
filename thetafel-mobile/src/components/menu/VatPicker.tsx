import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Text } from '@/components/primitives';
import { fontFamily, palette, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { VAT_HIGH_BP, VAT_LOW_BP } from '@/lib/menu/types';

type Props = {
  value: number;
  onChange: (bp: number) => void;
  disabled?: boolean;
};

const OPTIONS: readonly { bp: number; label: string; hint: string }[] = [
  { bp: VAT_LOW_BP, label: '9%', hint: 'Food, non-alcoholic' },
  { bp: VAT_HIGH_BP, label: '21%', hint: 'Alcohol, other' },
];

export function VatPicker({ value, onChange, disabled }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <View>
      <Text variant="caption" tone="secondary" style={{ marginBottom: spacing.xs }}>
        VAT rate
      </Text>
      <View style={styles.row}>
        {OPTIONS.map((opt) => {
          const active = value === opt.bp;
          return (
            <Pressable
              key={opt.bp}
              accessibilityRole="button"
              accessibilityState={{ selected: active, disabled: !!disabled }}
              disabled={disabled}
              onPress={() => onChange(opt.bp)}
              style={({ pressed }) => [
                styles.pill,
                active && styles.pillActive,
                pressed && !active && { backgroundColor: semantic.bg.subtle },
                disabled && { opacity: 0.55 },
              ]}>
              <Text
                style={[
                  styles.pillText,
                  { color: active ? palette.cream : semantic.text.primary },
                ]}>
                {opt.label}
              </Text>
              <Text
                variant="caption"
                style={{ color: active ? palette.amberLight : semantic.text.muted }}>
                {opt.hint}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  pill: {
    flex: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    borderRadius: radius.button,
    backgroundColor: semantic.bg.muted,
    borderWidth: 1,
    borderColor: semantic.border.default,
    alignItems: 'center',
  },
  pillActive: {
    backgroundColor: palette.amber,
    borderColor: palette.amber,
  },
  pillText: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 18,
  },
});
