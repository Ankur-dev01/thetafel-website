import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Card } from '@/components/composite';
import { Badge, IconButton, Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import type { MenuCategory } from '@/lib/menu/types';
import { localisedName, secondaryName } from '@/lib/localisedName';

type Props = {
  category: MenuCategory;
  index: number;
  total: number;
  onPress: () => void;
  onEdit: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  disabled?: boolean;
};

export function CategoryRow({
  category,
  index,
  total,
  onPress,
  onEdit,
  onMoveUp,
  onMoveDown,
  disabled,
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t, i18n } = useT();
  const primaryName = localisedName(category.name_nl, category.name_en, i18n.language);
  const otherName = secondaryName(category.name_nl, category.name_en, i18n.language);
  const visibleLabel =
    category.visible_qr && category.visible_takeaway
      ? 'QR · Takeaway'
      : category.visible_qr
        ? 'QR only'
        : category.visible_takeaway
          ? 'Takeaway only'
          : 'Hidden';

  return (
    <Pressable onPress={onPress} accessibilityRole="button" disabled={disabled}>
      {({ pressed }) => (
        <Card padding="md" style={pressed ? styles.pressed : undefined}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text variant="h3" numberOfLines={1}>
                {primaryName}
              </Text>
              {otherName ? (
                <Text tone="secondary" variant="caption" numberOfLines={1}>
                  {otherName}
                </Text>
              ) : null}
              <View style={styles.metaRow}>
                <Badge label={`${category.item_count} items`} tone="neutral" />
                <Text tone="muted" variant="caption">
                  {visibleLabel}
                </Text>
                {category.window_start && category.window_end ? (
                  <Text tone="muted" variant="caption">
                    · {category.window_start}–{category.window_end}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={styles.actions}>
              <IconButton
                accessibilityLabel={t("a11y_labels.moveUp")}
                disabled={disabled || index === 0}
                onPress={onMoveUp}>
                <Text style={styles.arrow}>↑</Text>
              </IconButton>
              <IconButton
                accessibilityLabel={t("a11y_labels.moveDown")}
                disabled={disabled || index === total - 1}
                onPress={onMoveDown}>
                <Text style={styles.arrow}>↓</Text>
              </IconButton>
              <IconButton accessibilityLabel={t("a11y_labels.edit")} onPress={onEdit} disabled={disabled}>
                <Text style={styles.editGlyph}>✎</Text>
              </IconButton>
            </View>
          </View>
        </Card>
      )}
    </Pressable>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  pressed: {
    backgroundColor: semantic.bg.muted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    flexWrap: 'wrap',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  arrow: {
    fontSize: 18,
    color: semantic.text.primary,
    fontFamily: 'Jost_600SemiBold',
  },
  editGlyph: {
    fontSize: 16,
    color: semantic.text.primary,
  },
});
