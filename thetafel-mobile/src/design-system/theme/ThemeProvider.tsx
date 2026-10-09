// Theme provider — Dark (default) / Light / System.
//
// Owns three things:
//   - the user's preferred `mode` ('dark' | 'light' | 'system'), persisted
//     in AsyncStorage so it survives app restarts;
//   - the resolved `scheme` ('dark' | 'light') after folding `mode` with
//     the device's `useColorScheme()` (only consulted when `mode === 'system'`);
//   - the active `semantic` token set.
//
// Everything else is derived. New screens read all three from `useTheme()`
// (see `src/hooks/use-theme.ts`); legacy screens that still import
// `semantic` directly from `@/design-system` keep working but render in
// the default scheme — see the A1 note in `design-system/tokens.ts`.

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';

import { semanticDark, semanticLight, type Semantic } from '../tokens';

export type ThemeMode = 'dark' | 'light' | 'system';
export type ThemeScheme = 'dark' | 'light';

const STORAGE_KEY = 'tafel.theme.mode.v1';
const DEFAULT_MODE: ThemeMode = 'dark';

export type ThemeContextValue = {
  mode: ThemeMode;
  scheme: ThemeScheme;
  isDark: boolean;
  semantic: Semantic;
  setMode: (next: ThemeMode) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveScheme(mode: ThemeMode, deviceScheme: ThemeScheme): ThemeScheme {
  if (mode === 'system') return deviceScheme;
  return mode;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Device scheme ('light' | 'dark' | null). Null falls back to the default.
  const device = useColorScheme();
  const deviceScheme: ThemeScheme = device === 'light' ? 'light' : 'dark';

  const [mode, setModeState] = useState<ThemeMode>(DEFAULT_MODE);
  const [hydrated, setHydrated] = useState(false);

  // Load persisted preference once.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled) return;
        if (raw === 'dark' || raw === 'light' || raw === 'system') {
          setModeState(raw);
        }
      })
      .catch(() => {
        // Storage read failure → keep the default. Not fatal.
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setMode = useCallback(async (next: ThemeMode) => {
    setModeState(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, next);
    } catch {
      // A failed write just means the next cold start reverts to the
      // last successfully persisted value. Not fatal.
    }
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const scheme = resolveScheme(mode, deviceScheme);
    return {
      mode,
      scheme,
      isDark: scheme === 'dark',
      semantic: scheme === 'dark' ? semanticDark : semanticLight,
      setMode,
    };
  }, [mode, deviceScheme, setMode]);

  // We don't block rendering on hydration — the DEFAULT_MODE is also the
  // post-hydration value for a brand-new install, so a brief flash is only
  // possible for returning users who switched away from the default. If
  // that becomes visible, gate `children` on `hydrated`.
  void hydrated;

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeContext(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside a <ThemeProvider>.');
  }
  return ctx;
}
