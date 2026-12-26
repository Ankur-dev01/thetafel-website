import { Card, EmptyState } from '@/components/composite';
import { useT } from '@/i18n';

type Props = {
  title?: string;
  description?: string;
};

export function EmptyTabs({ title, description }: Props) {
  const { t } = useT();
  return (
    <Card>
      <EmptyState
        title={title ?? t('tabs_ui.noOpenTitle')}
        description={description ?? t('tabs_ui.noOpenBody')}
      />
    </Card>
  );
}
