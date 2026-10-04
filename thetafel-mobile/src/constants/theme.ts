/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

// Legacy palette retained for `@/hooks/use-theme` consumers (ThemedText,
// ThemedView, WebBadge, HintRow, AppTabs on web). Values were originally an
// Expo/Radix template grey scale — remapped to the official Tafel Brandbook
// neutral system so legacy components match the design system.
// Canonical brand tokens live in `src/design-system/tokens.ts`.
export const Colors = {
  light: {
    text: '#101010',              // Brandbook near-black (primary text)
    background: '#fff6ec',        // Brandbook warm cream (page bg)
    backgroundElement: '#ffecd3', // Brandbook warm neutral (subtle surface)
    backgroundSelected: '#fdf5c8',// Brandbook light ochre neutral
    textSecondary: '#434343',     // Brandbook dark grey (secondary text)
  },
  dark: {
    text: '#fff6ec',              // Brandbook warm cream (inverse text)
    background: '#101010',        // Brandbook near-black (dark surface)
    backgroundElement: '#292929', // Brandbook grey 800 (dark elevated)
    backgroundSelected: '#434343',// Brandbook dark grey (selected dark)
    textSecondary: '#a5a5a5',     // Brandbook light grey (muted on dark)
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
