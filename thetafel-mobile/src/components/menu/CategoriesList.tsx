import { View } from 'react-native';

import { spacing } from '@/design-system';
import type { MenuCategory } from '@/lib/menu/types';

import { CategoryRow } from './CategoryRow';

type Props = {
  categories: MenuCategory[];
  onOpen: (category: MenuCategory) => void;
  onEdit: (category: MenuCategory) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
  disabled?: boolean;
};

// Categories are ordered by `display_order` on the server; we render in the
// order given and let the caller trigger reorder via move-up / move-down.
export function CategoriesList({
  categories,
  onOpen,
  onEdit,
  onMove,
  disabled,
}: Props) {
  return (
    <View style={{ gap: spacing.md }}>
      {categories.map((cat, i) => (
        <CategoryRow
          key={cat.id}
          category={cat}
          index={i}
          total={categories.length}
          onPress={() => onOpen(cat)}
          onEdit={() => onEdit(cat)}
          onMoveUp={() => onMove(i, i - 1)}
          onMoveDown={() => onMove(i, i + 1)}
          disabled={disabled}
        />
      ))}
    </View>
  );
}
