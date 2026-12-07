import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';

import { fontFamily, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { Icon } from '@/components/kit/Icon';
import { PressableScale } from '@/components/kit/PressableScale';
import { Text } from './Text';

export type SelectOption<T extends string = string> = {
  value: T;
  label: string;
};

type Props<T extends string> = {
  label?: string;
  placeholder?: string;
  options: readonly SelectOption<T>[];
  value: T | null;
  onChange: (next: T) => void;
  disabled?: boolean;
};

// Redesign: field-shaped trigger with a drawn chevron; options open in a
// centred cream card that zooms in, the chosen row marked with an ink tick.
export function Select<T extends string>({
  label,
  placeholder,
  options,
  value,
  onChange,
  disabled,
}: Props<T>) {
  const { semantic } = useTheme();
  const { t } = useT();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value) ?? null;

  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Text tone="secondary" style={styles.label}>
          {label}
        </Text>
      ) : null}

      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled, expanded: open }}
        disabled={disabled}
        scaleTo={0.985}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: disabled ? semantic.bg.muted : pressed ? semantic.bg.subtle : semantic.bg.elevated,
          },
        ]}>
        <Text tone={selected ? (disabled ? 'muted' : 'primary') : 'muted'} style={{ flex: 1 }} numberOfLines={1}>
          {selected ? selected.label : (placeholder ?? t('common.select'))}
        </Text>
        <Icon name="chev" size={18} color={semantic.text.muted} />
      </PressableScale>

      <Modal visible={open} transparent animationType="none" onRequestClose={() => setOpen(false)}>
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel={t('common.close')} />
          <Animated.View entering={ZoomIn.springify().damping(20).stiffness(260)} style={styles.card} accessibilityViewIsModal>
            {label ? (
              <Text variant="h2" style={{ marginBottom: spacing.sm, paddingHorizontal: spacing.sm }}>
                {label}
              </Text>
            ) : null}
            <ScrollView contentContainerStyle={{ paddingVertical: spacing.xs }} style={{ maxHeight: 360 }}>
              {options.map((opt) => {
                const active = opt.value === value;
                return (
                  <Pressable
                    key={opt.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      active && { backgroundColor: semantic.bg.default },
                      pressed && { backgroundColor: semantic.bg.muted },
                    ]}>
                    <Text style={{ flex: 1, fontFamily: active ? fontFamily.bodySemibold : fontFamily.body }}>{opt.label}</Text>
                    {active ? (
                      <View style={[styles.tick, { backgroundColor: semantic.ink.bg }]}>
                        <Icon name="check" size={14} color={semantic.ink.fg} strokeWidth={2.4} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
}

const makeStyles = (semantic: Semantic) =>
  StyleSheet.create({
    label: { marginLeft: spacing.xs, fontFamily: fontFamily.bodyMedium, fontSize: 14, lineHeight: 18 },
    trigger: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 54,
      paddingHorizontal: 18,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: semantic.border.default,
    },
    backdrop: {
      flex: 1,
      backgroundColor: semantic.overlay,
      justifyContent: 'center',
      padding: spacing.xl,
    },
    card: {
      backgroundColor: semantic.bg.elevated,
      borderRadius: radius.block,
      padding: spacing.md,
      paddingTop: spacing.lg,
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 50,
      paddingHorizontal: spacing.md,
      borderRadius: radius.row - 6,
    },
    tick: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  });
