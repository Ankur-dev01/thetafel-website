import { useTranslations } from 'next-intl';
import MenuTag from './MenuTag';

type DietaryChipProps = {
  tag: string;
  onSheet?: boolean;
};

/** One diet-tag pill (vegan/vegetarian/halal/kosher/gluten_free) — labels reused from consumer.menu.dietTags. */
export default function DietaryChip({ tag, onSheet = false }: DietaryChipProps) {
  const t = useTranslations('consumer.menu.dietTags');
  let label: string;
  try {
    label = t(tag);
  } catch {
    label = tag;
  }
  return <MenuTag label={label} onSheet={onSheet} />;
}
