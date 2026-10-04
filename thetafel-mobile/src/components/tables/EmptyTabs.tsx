import { Card, EmptyState } from '@/components/composite';

type Props = {
  title?: string;
  description?: string;
};

export function EmptyTabs({ title, description }: Props) {
  return (
    <Card>
      <EmptyState
        title={title ?? 'No open tabs'}
        description={
          description ??
          'When a guest opens a tab, it will show up here. Pull down to refresh or wait for the next poll.'
        }
      />
    </Card>
  );
}
