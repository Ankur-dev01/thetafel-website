import { DarkTheme, DefaultTheme, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { AuthGate } from '@/components/auth';
import { ToastProvider } from '@/components/composite';
import { OfflineBanner, RootErrorBoundary } from '@/components/shell';
import { ThemeProvider, useTafelFonts } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { initI18n } from '@/i18n';

initI18n();

SplashScreen.preventAutoHideAsync();

// App-wide fallback for uncaught render errors (Expo Router picks this up).
export { RootErrorBoundary as ErrorBoundary };

function AppShell() {
  const { isDark } = useTheme();
  const [fontsLoaded, fontError] = useTafelFonts();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <NavThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      {/* Follow the in-app theme, not the OS, so a user who picked Light
          via Settings → Appearance sees light status-bar glyphs even when
          the device is in dark mode (and vice versa). */}
      <StatusBar style={isDark ? 'light' : 'dark'} />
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
