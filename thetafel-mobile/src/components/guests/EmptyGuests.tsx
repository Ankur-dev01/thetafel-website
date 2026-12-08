import { EmptyState } from '@/components/composite';
import { useT } from '@/i18n';

type Props = {
  query: string;
};

export function EmptyGuests({ query }: Props) {
  const { t } = useT();
  if (query.length > 0) {
    return (
      <EmptyState
        title={t("empty.noGuestsMatch")}
        description={t('empty_more.guestsSearchDesc', { query })}
      />
    );
  }
  return (
    <EmptyState
      title={t("empty.noGuestsYet")}
      description={t('empty_more.guestsDesc')}
    />
  );
}
