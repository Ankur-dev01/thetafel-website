import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Text } from '@/components/primitives';
import { fontFamily, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { VAT_HIGH_BP, VAT_LOW_BP } from '@/lib/menu/types';

type Props = {
  value: number;
  onChange: (bp: number) => void;
  disabled?: boolean;
};

const OPTIONS: readonly { bp: number; label: string; hint: string }[] = [
  { bp: VAT_LOW_BP, label: '9%', hint: 'menu_form.vatLowHint' },
  { bp: VAT_HIGH_BP, label: '21%', hint: 'menu_form.vatHighHint' },
];

export function VatPicker({ value, onChange, disabled }: Props) {
  const { semantic } = useTheme();
  const { t } = useT();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <View>
      <Text variant="caption" tone="secondary" style={{ marginBottom: spacing.xs }}>
        {t('menu_ui.vatRate')}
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
                  { color: active ? semantic.ink.fg : semantic.text.primary },
                ]}>
                {opt.label}
              </Text>
              <Text
                variant="caption"
                style={{ color: active ? semantic.ink.fg : semantic.text.muted, opacity: active ? 0.7 : 1 }}>
                {t(opt.hint)}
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
    borderRadius: radius.row,
    backgroundColor: semantic.bg.elevated,
    borderWidth: 1,
    borderColor: semantic.border.default,
    alignItems: 'center',
  },
  pillActive: {
    backgroundColor: semantic.ink.bg,
    borderColor: semantic.ink.bg,
  },
  pillText: {
    fontFamily: fontFamily.monoSemibold,
    fontSize: 20,
  },
});
