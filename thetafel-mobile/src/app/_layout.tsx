import { DarkTheme, DefaultTheme, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { AuthGate } from '@/components/auth';
import { ToastProvider } from '@/components/composite';
import { OfflineBanner, RootErrorBoundary } from '@/components/shell';
import { semanticDark, semanticLight, ThemeProvider, useTafelFonts } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useOtaUpdates } from '@/hooks/useOtaUpdates';
import { initI18n } from '@/i18n';

initI18n();

SplashScreen.preventAutoHideAsync();

// Pin native surfaces (e.g. the iOS tab-bar "More" overflow) to the Tafel
// cream / night backgrounds so they match the in-app theme instead of
// defaulting to pure white / pure black.
const TafelLightTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: semanticLight.bg.default, card: semanticLight.shell.bg, primary: semanticLight.accent.primary },
};
const TafelDarkTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: semanticDark.bg.default, card: semanticDark.shell.bg, primary: semanticDark.accent.primary },
};

// App-wide fallback for uncaught render errors (Expo Router picks this up).
export { RootErrorBoundary as ErrorBoundary };

function AppShell() {
  const { isDark } = useTheme();
  const [fontsLoaded, fontError] = useTafelFonts();
  useOtaUpdates();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <NavThemeProvider value={isDark ? TafelDarkTheme : TafelLightTheme}>
      {/* Redesign: every screen opens on the ink shell (header, login), in
          both themes, so the status-bar glyphs are always light. */}
      <StatusBar style="light" />
      <ToastProvider>
        <AnimatedSplashOverlay />
        <AuthGate>
          <AppTabs />
        </AuthGate>
        <OfflineBanner />
      </ToastProvider>
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  );
}
