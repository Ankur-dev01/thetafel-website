// Shared, theme-aware screenOptions for every expo-router <Stack>.
//
// Redesign (Dec 2026): stack headers are part of the ink shell in both
// themes — ink bar, cream title in condensed caps, cream back chevron — and
// the screen below is the cream (light) / charcoal (dark) sheet, matching
// the tab landing screens' ScreenHeader.

import { createElement, useMemo } from 'react';

import { HeaderBack } from '@/components/shell/HeaderBack';

import { fontFamily } from '../tokens';
import { useThemeContext } from './ThemeProvider';

export function useStackScreenOptions() {
  const { semantic } = useThemeContext();
  return useMemo(
    () => ({
      headerStyle: { backgroundColor: semantic.shell.bg },
      headerTitleStyle: { fontFamily: fontFamily.display, fontSize: 22, color: semantic.shell.fg },
      headerTintColor: semantic.shell.fg,
      headerShadowVisible: false,
      headerBackVisible: false,
      headerLeft: ({ canGoBack }: { canGoBack?: boolean }) => createElement(HeaderBack, { canGoBack }),
      contentStyle: { backgroundColor: semantic.bg.default },
      animation: 'slide_from_right' as const,
    }),
    [semantic],
  );
}
