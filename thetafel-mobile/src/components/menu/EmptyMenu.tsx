import { Card, EmptyState } from '@/components/composite';

type Props = {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyMenu({
  title = 'Nothing here yet',
  description = 'Add your first entry to get started.',
  actionLabel,
  onAction,
}: Props) {
  return (
    <Card>
      <EmptyState
        title={title}
        description={description}
        actionLabel={actionLabel}
        onAction={onAction}
      />
    </Card>
  );
}
