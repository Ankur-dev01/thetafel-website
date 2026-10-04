import { EmptyState } from '@/components/composite';

type Props = {
  query: string;
};

export function EmptyGuests({ query }: Props) {
  if (query.length > 0) {
    return (
      <EmptyState
        title="No guests match"
        description={`Nothing found for “${query}”. Try a different name, email or phone.`}
      />
    );
  }
  return (
    <EmptyState
      title="No guests yet"
      description="Guests appear here after their first booking or order at your restaurant."
    />
  );
}
