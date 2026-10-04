import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { AuthGate } from '@/components/auth';
import { ToastProvider } from '@/components/composite';
import { OfflineBanner, RootErrorBoundary } from '@/components/shell';
import { useTafelFonts } from '@/design-system';

SplashScreen.preventAutoHideAsync();

// App-wide fallback for uncaught render errors (Expo Router picks this up).
export { RootErrorBoundary as ErrorBoundary };

export default function TabLayout() {
  const colorScheme = useColorScheme();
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
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <ToastProvider>
        <AnimatedSplashOverlay />
        <AuthGate>
          <AppTabs />
        </AuthGate>
        <OfflineBanner />
      </ToastProvider>
    </ThemeProvider>
  );
}
