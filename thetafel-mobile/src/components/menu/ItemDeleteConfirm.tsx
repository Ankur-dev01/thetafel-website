import { Dialog } from '@/components/composite';
import { useT } from '@/i18n';
import type { MenuItem } from '@/lib/menu/types';
import { localisedName } from '@/lib/localisedName';

type Props = {
  visible: boolean;
  item: MenuItem | null;
  onDismiss: () => void;
  onConfirm: () => void;
};

// Hard delete on the server — variants cascade automatically. Historical
// order rows keep their snapshot fields so past receipts stay complete;
// we still warn the operator this is irreversible.
export function ItemDeleteConfirm({ visible, item, onDismiss, onConfirm }: Props) {
  const { t, i18n } = useT();
  return (
    <Dialog
      visible={visible}
      variant="destructive"
      title={t("sheets_more.deleteItem")}
      message={
        item
          ? t('menu_form.deleteItemBody', { name: localisedName(item.name_nl, item.name_en, i18n.language) })
          : t('menu_form.cannotUndo')
      }
      confirmLabel={t('menu_form.delete')}
      cancelLabel={t('menu_form.keep')}
      onConfirm={onConfirm}
      onDismiss={onDismiss}
    />
  );
}
