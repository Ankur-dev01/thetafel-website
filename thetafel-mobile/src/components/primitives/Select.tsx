import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { palette, radius, shadow, spacing, typography, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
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

export function Select<T extends string>({
  label,
  placeholder = 'Select…',
  options,
  value,
  onChange,
  disabled,
}: Props<T>) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value) ?? null;

  return (
    <View style={{ gap: spacing.xs }}>
      {label ? (
        <Text variant="caption" tone="secondary" style={{ marginLeft: spacing.xs }}>
          {label}
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: pressed ? semantic.bg.subtle : semantic.bg.elevated,
            opacity: disabled ? 0.6 : 1,
          },
        ]}>
        <Text tone={selected ? 'primary' : 'muted'}>
          {selected ? selected.label : placeholder}
        </Text>
        <Text tone="muted" style={styles.caret}>
          ▾
        </Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable
            style={styles.card}
            onPress={(e) => e.stopPropagation()}
            accessibilityViewIsModal>
            {label ? (
              <Text
                variant="overline"
                tone="muted"
                style={{ marginBottom: spacing.sm }}>
                {label}
              </Text>
            ) : null}
            <ScrollView
              contentContainerStyle={{ paddingVertical: spacing.xs }}
              style={{ maxHeight: 320 }}>
              {options.map((opt) => {
                const active = opt.value === value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      pressed && { backgroundColor: semantic.bg.muted },
                    ]}>
                    <Text
                      style={[
                        typography.body,
                        { color: active ? palette.amber : semantic.text.primary },
                      ]}>
                      {opt.label}
                    </Text>
                    {active ? <Text tone="accent">✓</Text> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: spacing.base,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: semantic.border.strong,
  },
  caret: {
    fontSize: 14,
    marginLeft: spacing.sm,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,13,8,0.55)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    backgroundColor: semantic.bg.elevated,
    borderRadius: radius.card,
    padding: spacing.lg,
    ...shadow.sheet,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
  },
});
