import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Icon, PressableScale } from '@/components/kit';
import { IconButton, Text } from '@/components/primitives';
import { fontFamily, radius, spacing, type Semantic } from '@/design-system';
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

// Redesign: a white row card — mono position number, category name in
// condensed caps, quiet meta line, and a compact column of drawn reorder
// arrows next to the edit pencil.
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
  const hidden = !category.visible_qr && !category.visible_takeaway;
  const visibleLabel =
    category.visible_qr && category.visible_takeaway
      ? t('menu_ui.visBoth')
      : category.visible_qr
        ? t('menu_ui.visQr')
        : category.visible_takeaway
          ? t('menu_ui.visTakeaway')
          : t('menu_ui.visHidden');
  const items =
    category.item_count === 1 ? t('menu_ui.itemsOne') : t('menu_ui.items', { count: category.item_count });

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={primaryName}
      disabled={disabled}
      scaleTo={0.985}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? semantic.bg.muted : semantic.bg.elevated }]}>
      <View style={styles.index}>
        <Text style={styles.indexText}>{String(index + 1).padStart(2, '0')}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="h2" numberOfLines={1}>
          {primaryName}
        </Text>
        {otherName ? (
          <Text tone="muted" variant="caption" numberOfLines={1}>
            {otherName}
          </Text>
        ) : null}
        <View style={styles.metaRow}>
          <Text style={styles.count}>{items}</Text>
          <View style={styles.dot} />
          <Icon name={hidden ? 'eyeOff' : 'eye'} size={13} color={semantic.text.muted} />
          <Text tone="muted" variant="caption" numberOfLines={1}>
            {visibleLabel}
          </Text>
          {category.window_start && category.window_end ? (
            <>
              <View style={styles.dot} />
              <Text style={styles.count}>
                {category.window_start}–{category.window_end}
              </Text>
            </>
          ) : null}
        </View>
      </View>
      <View style={styles.reorder}>
        <IconButton
          icon="chevUp"
          size={32}
          accessibilityLabel={t('a11y_labels.moveUp')}
          disabled={disabled || index === 0}
          onPress={onMoveUp}
        />
        <IconButton
          icon="chev"
          size={32}
          accessibilityLabel={t('a11y_labels.moveDown')}
          disabled={disabled || index === total - 1}
          onPress={onMoveDown}
        />
      </View>
      <IconButton icon="pencil" variant="filled" accessibilityLabel={t('a11y_labels.edit')} onPress={onEdit} disabled={disabled} />
    </PressableScale>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: semantic.border.default,
  },
  index: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: semantic.bg.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 13,
    color: semantic.text.secondary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  count: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    color: semantic.text.secondary,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: semantic.text.muted,
  },
  reorder: {
    gap: 0,
  },
});
