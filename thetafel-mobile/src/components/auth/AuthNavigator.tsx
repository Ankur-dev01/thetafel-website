import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { ForgotPasswordScreen } from './ForgotPasswordScreen';
import { LoginScreen } from './LoginScreen';

type Route = 'login' | 'forgot';

// Small in-memory router for the unauthenticated stack.
// Keeps the auth flow self-contained without adding new Expo Router routes.
export function AuthNavigator() {
  const [route, setRoute] = useState<Route>('login');

  // These screens aren't Expo Router routes, so Android's back button would
  // close the app from "forgot password" instead of going back to sign-in.
  useEffect(() => {
    if (route !== 'forgot') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setRoute('login');
      return true;
    });
    return () => sub.remove();
  }, [route]);

  if (route === 'forgot') {
    return <ForgotPasswordScreen onBack={() => setRoute('login')} />;
  }
  return <LoginScreen onForgotPassword={() => setRoute('forgot')} />;
}
