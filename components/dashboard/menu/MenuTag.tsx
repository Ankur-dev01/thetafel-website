/**
 * Small lowercase mono tag for allergens and diet info (approved menu design).
 * `onSheet`: the tag sits on the cream sheet (detail panel), so it turns white.
 */
export default function MenuTag({ label, onSheet = false }: { label: string; onSheet?: boolean }) {
  return (
    <span
      className={`tf-num inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] leading-tight text-ink lowercase ${onSheet ? 'bg-paper' : 'bg-sheet'}`}
    >
      {label}
    </span>
  );
}
