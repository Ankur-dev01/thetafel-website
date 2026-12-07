import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatEuros } from '@/lib/format';
import { localisedName } from '@/lib/localisedName';
import { modifierNames, type OrderLine } from '@/lib/orders/types';

type Props = {
  items: OrderLine[];
  guestNote?: string | null;
  /** Kitchen cards: bigger text so it reads from arm's length. */
  large?: boolean;
  /** Show each line's price (detail screen). Cards leave it out. */
  showPrices?: boolean;
};

// What the guest ordered: "2× Burger", with each line's modifiers and note
// under it, then the guest's note for the whole order. Used on the order
// cards (so the kitchen sees what to cook without opening the order) and on
// the order detail screen.
export function OrderItemsList({ items, guestNote, large, showPrices }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t, i18n } = useT();
  const nameVariant = large ? 'h3' : 'bodyStrong';
  const note = guestNote?.trim();

  return (
    <View style={styles.list} accessibilityRole="list">
      {items.map((item) => {
        const mods = modifierNames(item.modifiers);
        const itemNote = item.item_notes?.trim();
        return (
          <View key={item.id} style={styles.line}>
            <View style={styles.lineRow}>
              <View style={[styles.qtyPill, { backgroundColor: semantic.bg.muted }]}>
                <Text variant={large ? 'num' : 'numS'} style={{ color: semantic.text.primary }}>
                  {item.quantity}×
                </Text>
              </View>
              <Text variant={nameVariant} style={styles.name}>
                {localisedName(item.name_snapshot, item.name_en, i18n.language)}
              </Text>
              {showPrices ? <Text variant="num" tone="secondary">{formatEuros(item.line_total_cents)}</Text> : null}
            </View>
            {mods.length > 0 ? (
              <Text tone="secondary" variant={large ? 'body' : 'caption'} style={styles.sub}>
                {mods.join(', ')}
              </Text>
            ) : null}
            {itemNote ? (
              <Text tone="accent" variant={large ? 'body' : 'caption'} style={styles.sub}>
                {t('order_labels.itemNote', { note: itemNote })}
              </Text>
            ) : null}
          </View>
        );
      })}
      {note ? (
        <View style={[styles.noteBox, { backgroundColor: semantic.accent.secondaryTint }]}>
          <Text variant="overline" tone="secondary">
            {t('order_labels.guestNote')}
          </Text>
          <Text variant={large ? 'bodyStrong' : 'body'} style={{ marginTop: 2 }}>
            {note}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (semantic: Semantic) =>
  StyleSheet.create({
    list: {
      gap: spacing.sm,
    },
    line: {
      gap: 2,
    },
    lineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    qtyPill: { minWidth: 34, height: 26, paddingHorizontal: 6, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    name: {
      flex: 1,
    },
    sub: {
      paddingLeft: 34 + spacing.sm,
    },
    noteBox: {
      marginTop: spacing.xs,
      padding: spacing.md,
      borderRadius: 16,
    },
  });
