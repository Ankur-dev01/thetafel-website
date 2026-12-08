import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Icon, Pill, PressableScale } from '@/components/kit';
import { IconButton, Text, Toggle } from '@/components/primitives';
import { fontFamily, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatEuros } from '@/lib/format';
import { DIET_LABELS, splitTags, type DietCode, type MenuItem } from '@/lib/menu/types';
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
      ? t('menu_ui.visBoth')
      : item.visible_qr
        ? t('menu_ui.visQr')
        : item.visible_takeaway
          ? t('menu_ui.visTakeaway')
          : t('menu_ui.visHidden');

  // Redesign: white row card — photo (or a drawn placeholder), name, mono
  // price, reorder arrows; below, quiet pills and the availability switch
  // in a soft well. An 86'd item dims its photo and name.
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={primaryName}
      disabled={disabled}
      scaleTo={0.985}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? semantic.bg.muted : semantic.bg.elevated }]}>
      <View style={styles.top}>
        {item.photo_thumb_url ? (
          <Image
            source={{ uri: item.photo_thumb_url }}
            style={[styles.thumb, !item.available && { opacity: 0.45 }]}
            contentFit="cover"
            transition={120}
            accessibilityLabel={primaryName}
          />
        ) : (
          <View style={[styles.thumb, styles.thumbPlaceholder]} accessibilityLabel={t('menu_ui.noPhoto')}>
            <Icon name="camera" size={20} color={semantic.text.muted} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" numberOfLines={1} style={!item.available ? { color: semantic.text.muted } : null}>
            {primaryName}
          </Text>
          {otherName ? (
            <Text tone="muted" variant="caption" numberOfLines={1}>
              {otherName}
            </Text>
          ) : null}
          <Text variant="num" style={{ marginTop: 4 }}>
            {formatEuros(item.price_cents)}
          </Text>
        </View>
        <View>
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
      </View>

      <View style={styles.badgeRow}>
        <Pill tone="neutral" size="sm" icon={item.visible_qr || item.visible_takeaway ? 'eye' : 'eyeOff'}>
          {visibleLabel}
        </Pill>
        {allergens.length > 0 ? (
          <Pill tone="danger" size="sm" icon="alert">
            {allergens.length === 1 ? t('menu_ui.allergensOne') : t('menu_ui.allergens', { count: allergens.length })}
          </Pill>
        ) : null}
        {diet.length > 0 ? (
          <Pill tone="done" size="sm" icon="leaf">
            {diet.map((d) => DIET_LABELS[d as DietCode]?.[i18n.language?.startsWith('en') ? 'en' : 'nl'] ?? d).join(' · ')}
          </Pill>
        ) : null}
      </View>

      <View style={[styles.availRow, { backgroundColor: item.available ? semantic.tone.done.bg : semantic.bg.muted }]}>
        <Text
          variant="caption"
          style={{
            color: item.available ? semantic.tone.done.fg : semantic.text.muted,
            fontFamily: fontFamily.bodySemibold,
          }}>
          {item.available ? t('menu_ui.available') : t('menu_ui.unavailable')}
        </Text>
        <Toggle
          value={item.available}
          onValueChange={onToggleAvailable}
          disabled={disabled}
          accessibilityLabel={t('a11y_labels.available')}
        />
      </View>
    </PressableScale>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  card: {
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: semantic.border.default,
    gap: spacing.md,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: semantic.bg.muted,
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.input,
  },
});
