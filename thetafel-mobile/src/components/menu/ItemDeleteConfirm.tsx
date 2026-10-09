import { Dialog } from '@/components/composite';
import { useT } from '@/i18n';
import type { MenuItem } from '@/lib/menu/types';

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
  const { t } = useT();
  return (
    <Dialog
      visible={visible}
      variant="destructive"
      title={t("sheets_more.deleteItem")}
      message={
        item
          ? `"${item.name_nl}" will be permanently deleted. Its variants are removed with it. Past orders keep their receipt data.`
          : 'This cannot be undone.'
      }
      confirmLabel="Delete"
      cancelLabel="Keep"
      onConfirm={onConfirm}
      onDismiss={onDismiss}
    />
  );
}
