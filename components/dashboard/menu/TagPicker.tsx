'use client';

import { useTranslations } from 'next-intl';
import Icon from '@/components/dashboard/kit/Icon';
import { ALLERGEN_CODES, DIET_CODES } from '@/lib/menu/allergens';
import { normalizeDietaryTags } from '@/lib/dashboard/menu/normalizeTags';

type TagPickerProps = {
  value: string[];
  onChange: (tags: string[]) => void;
  disabled?: boolean;
};

/**
 * Two grouped sections of toggleable chips. Labels reuse the consumer
 * taxonomy translations (consumer.menu.allergens.* / .dietTags.*) so the
 * owner sees exactly the wording guests do.
 *
 * Emits through normalizeDietaryTags, so what leaves here is already deduped
 * and in canonical order — click order never reaches the server.
 */
export default function TagPicker({ value, onChange, disabled }: TagPickerProps) {
  const t = useTranslations('dashboard.menu.item.field.tags');
  const tAllergens = useTranslations('consumer.menu.allergens');
  const tDiet = useTranslations('consumer.menu.dietTags');

  const selected = new Set(value);

  function toggle(code: string) {
    const next = new Set(selected);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    onChange(normalizeDietaryTags([...next]));
  }

  function renderGroup(codes: readonly string[], label: string, translate: (code: string) => string, testidPrefix: string) {
    return (
      <div>
        <span className="mb-2 block text-[13px] font-semibold text-muted">{label}</span>
        <div className="flex flex-wrap gap-2">
          {codes.map((code) => {
            const active = selected.has(code);
            return (
              <button
                key={code}
                type="button"
                onClick={() => toggle(code)}
                disabled={disabled}
                aria-pressed={active}
                data-testid={`${testidPrefix}-${code}`}
                className={
                  'tafel-tap inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors disabled:opacity-50 ' +
                  (active ? 'bg-ink text-sheet' : 'bg-paper text-ink ring-1 ring-inset ring-hairline hover:ring-ink/40')
                }
              >
                {active && <Icon name="check" size={14} />}
                {translate(code)}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <h3 className="tf-display text-[22px] text-ink">{t('label')}</h3>
      {renderGroup(ALLERGEN_CODES, t('section.allergens'), (c) => tAllergens(c), 'tag-allergen')}
      {renderGroup(DIET_CODES, t('section.diet'), (c) => tDiet(c), 'tag-diet')}
    </section>
  );
}
