import { Card, EmptyState } from '@/components/composite';
import { useT } from '@/i18n';

type Props = {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyMenu({
  title,
  description,
  actionLabel,
  onAction,
}: Props) {
  const { t } = useT();
  return (
    <Card>
      <EmptyState
        title={title ?? t('empty_more.nothingYet')}
        description={description ?? t('empty_more.addFirst')}
        actionLabel={actionLabel}
        onAction={onAction}
      />
    </Card>
  );
}
