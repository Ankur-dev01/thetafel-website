import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Text } from '@/components/primitives';
import { fontFamily, palette, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import {
  ALLERGEN_CODES,
  ALLERGEN_LABELS,
  DIET_CODES,
  DIET_LABELS,
  type AllergenCode,
  type DietCode,
} from '@/lib/menu/types';

type Props = {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  locale?: 'nl' | 'en';
};

// Renders allergens and diet as two separate blocks (per website UX). Both
// halves write to the same `dietary_tags` array in server terms.
export function DietaryTagPicker({
  value,
  onChange,
  disabled,
  locale = 'en',
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  function toggle(tag: string) {
    if (disabled) return;
    if (value.includes(tag)) onChange(value.filter((t) => t !== tag));
    else onChange([...value, tag]);
  }

  return (
    <View style={{ gap: spacing.md }}>
      <View>
        <Text variant="overline" tone="muted" style={styles.section}>
          ALLERGENS
        </Text>
        <View style={styles.grid}>
          {(ALLERGEN_CODES as readonly AllergenCode[]).map((code) => (
            <TagChip
              key={code}
              label={ALLERGEN_LABELS[code][locale]}
              active={value.includes(code)}
              tone="allergen"
              disabled={!!disabled}
              onPress={() => toggle(code)}
            />
          ))}
        </View>
      </View>

      <View>
        <Text variant="overline" tone="muted" style={styles.section}>
          DIET
        </Text>
        <View style={styles.grid}>
          {(DIET_CODES as readonly DietCode[]).map((code) => (
            <TagChip
              key={code}
              label={DIET_LABELS[code][locale]}
              active={value.includes(code)}
              tone="diet"
              disabled={!!disabled}
              onPress={() => toggle(code)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

function TagChip({
  label,
  active,
  tone,
  disabled,
  onPress,
}: {
  label: string;
  active: boolean;
  tone: 'allergen' | 'diet';
  disabled: boolean;
  onPress: () => void;
}) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const activeBg = tone === 'allergen' ? '#8f2d15' : palette.amber;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        active && { backgroundColor: activeBg, borderColor: activeBg },
        pressed && !active && { backgroundColor: semantic.bg.subtle },
        disabled && { opacity: 0.55 },
      ]}>
      <Text
        style={[
          styles.chipText,
          { color: active ? palette.cream : semantic.text.primary },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  section: {
    marginBottom: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: semantic.border.default,
    backgroundColor: semantic.bg.muted,
  },
  chipText: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 13,
  },
});
