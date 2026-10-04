// Phase 9 · Item editor.
// - /menu/item/new?category=<uuid> → create form.
// - /menu/item/<itemId>            → edit form for the loaded item.
// Photo upload uses expo-image-picker + the existing FormData-aware
// multipart client wrapper. Variants, dietary tags and VAT are all edited
// inline against real endpoints.

export { ItemEditorScreen as default } from '@/components/menu/ItemEditorScreen';
