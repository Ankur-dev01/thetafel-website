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
        description={`Nothing found for “${query}”. Try a different name, email or phone.`}
      />
    );
  }
  return (
    <EmptyState
      title={t("empty.noGuestsYet")}
      description="Guests appear here after their first booking or order at your restaurant."
    />
  );
}
