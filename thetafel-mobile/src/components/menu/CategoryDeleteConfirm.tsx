import { Dialog } from '@/components/composite';
import { useT } from '@/i18n';
import type { MenuCategory } from '@/lib/menu/types';
import { localisedName } from '@/lib/localisedName';

type Props = {
  visible: boolean;
  category: MenuCategory | null;
  onDismiss: () => void;
  onConfirm: () => void;
};

// Destructive confirm. Server returns 409 has_items if the category still
// has items — the caller surfaces that as a distinct toast. We still show
// this dialog so the operator can confirm intent first.
export function CategoryDeleteConfirm({
  visible,
  category,
  onDismiss,
  onConfirm,
}: Props) {
  const { t, i18n } = useT();
  return (
    <Dialog
      visible={visible}
      variant="destructive"
      title={t("sheets_more.deleteCategory")}
      message={
        category
          ? `"${localisedName(category.name_nl, category.name_en, i18n.language)}" will be removed. This cannot be undone. If items still belong to this category, the server will block the delete.`
          : 'This cannot be undone.'
      }
      confirmLabel="Delete"
      cancelLabel="Keep"
      onConfirm={onConfirm}
      onDismiss={onDismiss}
    />
  );
}
