// Names that exist in Dutch and (optionally) English: menu categories, menu
// items, and order lines (Dutch snapshot + English name from the live menu).
//
// Dutch is the default. English is shown only when the app is in English and
// an English name exists; otherwise the Dutch name is used.

export function localisedName(
  nl: string,
  en: string | null | undefined,
  language: string | null | undefined,
): string {
  if (language?.startsWith('en') && en && en.trim().length > 0) return en;
  return nl;
}

// The "other language" name to show as a small subtitle on editing screens,
// so owners can still check both versions. Null when there is none to show.
export function secondaryName(
  nl: string,
  en: string | null | undefined,
  language: string | null | undefined,
): string | null {
  const hasEn = !!en && en.trim().length > 0;
  if (!hasEn) return null;
  return language?.startsWith('en') ? nl : (en as string);
}
