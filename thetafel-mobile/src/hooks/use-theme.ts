// Public theme hook. Thin re-export so callers can import from `@/hooks`.
// Implementation lives in `src/design-system/theme/ThemeProvider.tsx`.

export { useThemeContext as useTheme } from '@/design-system/theme/ThemeProvider';
export type { ThemeMode, ThemeScheme } from '@/design-system/theme/ThemeProvider';
