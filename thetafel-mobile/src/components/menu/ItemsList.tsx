import { View } from 'react-native';

import { spacing } from '@/design-system';
import type { MenuItem } from '@/lib/menu/types';

import { ItemRow } from './ItemRow';

type Props = {
  items: MenuItem[];
  onOpen: (item: MenuItem) => void;
  onToggleAvailable: (item: MenuItem, next: boolean) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
  disabled?: boolean;
};

export function ItemsList({
  items,
  onOpen,
  onToggleAvailable,
  onMove,
  disabled,
}: Props) {
  return (
    <View style={{ gap: spacing.md }}>
      {items.map((it, i) => (
        <ItemRow
          key={it.id}
          item={it}
          index={i}
          total={items.length}
          onPress={() => onOpen(it)}
          onToggleAvailable={(next) => onToggleAvailable(it, next)}
          onMoveUp={() => onMove(i, i - 1)}
          onMoveDown={() => onMove(i, i + 1)}
          disabled={disabled}
        />
      ))}
    </View>
  );
}
