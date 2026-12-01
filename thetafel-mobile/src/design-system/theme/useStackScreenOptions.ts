// Shared, theme-aware screenOptions for every expo-router <Stack> (APP-4).
//
// The stack headers and screen backgrounds used fixed light-palette colours (cream header, near-black
// title), so in the default dark theme a cream bar sat on top of dark screens. They now follow the
// active theme: dark header + light title in dark mode, cream header + dark title in light mode.

import { useMemo } from 'react';

import { fontFamily } from '../tokens';
import { useThemeContext } from './ThemeProvider';

export function useStackScreenOptions() {
  const { semantic } = useThemeContext();
  return useMemo(
    () => ({
      headerStyle: { backgroundColor: semantic.bg.default },
      headerTitleStyle: { fontFamily: fontFamily.bodySemibold, color: semantic.text.primary },
      headerTintColor: semantic.accent.primary,
      headerShadowVisible: false,
      contentStyle: { backgroundColor: semantic.bg.default },
    }),
    [semantic],
  );
}
