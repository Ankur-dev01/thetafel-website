import { useTranslations } from 'next-intl';
import MenuTag from './MenuTag';

type AllergenChipProps = {
  code: string;
  onSheet?: boolean;
};

/** One allergen/spicy pill — labels reused from consumer.menu.allergens (the same ones guests see). */
export default function AllergenChip({ code, onSheet = false }: AllergenChipProps) {
  const t = useTranslations('consumer.menu.allergens');
  let label: string;
  try {
    label = t(code);
  } catch {
    label = code;
  }
  return <MenuTag label={label} onSheet={onSheet} />;
}
