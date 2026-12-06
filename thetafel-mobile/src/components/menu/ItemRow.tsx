import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Card } from '@/components/composite';
import { Badge, IconButton, Text, Toggle } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatEuros } from '@/lib/format';
import { splitTags, type MenuItem } from '@/lib/menu/types';
import { localisedName, secondaryName } from '@/lib/localisedName';

type Props = {
  item: MenuItem;
  index: number;
  total: number;
  onPress: () => void;
  onToggleAvailable: (next: boolean) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  disabled?: boolean;
};

export function ItemRow({
  item,
  index,
  total,
  onPress,
  onToggleAvailable,
  onMoveUp,
  onMoveDown,
  disabled,
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t, i18n } = useT();
  const primaryName = localisedName(item.name_nl, item.name_en, i18n.language);
  const otherName = secondaryName(item.name_nl, item.name_en, i18n.language);
  const { allergens, diet } = splitTags(item.dietary_tags);
  const visibleLabel =
    item.visible_qr && item.visible_takeaway
      ? 'QR · Takeaway'
      : item.visible_qr
        ? 'QR only'
        : item.visible_takeaway
          ? 'Takeaway only'
          : 'Hidden';

  return (
    <Pressable onPress={onPress} accessibilityRole="button" disabled={disabled}>
      {({ pressed }) => (
        <Card padding="md" style={pressed ? styles.pressed : undefined}>
          <View style={styles.top}>
            {item.photo_thumb_url ? (
              <Image
                source={{ uri: item.photo_thumb_url }}
                style={styles.thumb}
                contentFit="cover"
                transition={120}
              />
            ) : (
              <View style={[styles.thumb, styles.thumbPlaceholder]}>
                <Text tone="muted" variant="caption">
                  No photo
                </Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {primaryName}
              </Text>
              {otherName ? (
                <Text tone="secondary" variant="caption" numberOfLines={1}>
                  {otherName}
                </Text>
              ) : null}
              <Text variant="bodyStrong" style={{ marginTop: spacing.xs }}>
                {formatEuros(item.price_cents)}
              </Text>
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
            </View>
          </View>

          <View style={styles.bottom}>
            <View style={styles.badgeRow}>
              <Badge label={visibleLabel} tone="neutral" />
              {allergens.length > 0 ? (
                <Badge label={`${allergens.length} allergen${allergens.length === 1 ? '' : 's'}`} tone="neutral" />
              ) : null}
              {diet.length > 0 ? (
                <Badge label={diet.join(' · ')} tone="accent" />
              ) : null}
            </View>
            <View style={styles.availRow}>
              <Text variant="caption" tone={item.available ? 'primary' : 'muted'}>
                {item.available ? 'Available' : '86 · not available'}
              </Text>
              <Toggle
                value={item.available}
                onValueChange={onToggleAvailable}
                disabled={disabled}
                accessibilityLabel={t("a11y_labels.available")}
              />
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
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: semantic.bg.muted,
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  arrow: {
    fontSize: 18,
    color: semantic.text.primary,
    fontFamily: 'Jost_600SemiBold',
  },
  bottom: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
    gap: spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
