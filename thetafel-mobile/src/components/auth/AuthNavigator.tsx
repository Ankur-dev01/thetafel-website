import { useState } from 'react';

import { ForgotPasswordScreen } from './ForgotPasswordScreen';
import { LoginScreen } from './LoginScreen';

type Route = 'login' | 'forgot';

// Small in-memory router for the unauthenticated stack.
// Keeps the auth flow self-contained without adding new Expo Router routes.
export function AuthNavigator() {
  const [route, setRoute] = useState<Route>('login');

  if (route === 'forgot') {
    return <ForgotPasswordScreen onBack={() => setRoute('login')} />;
  }
  return <LoginScreen onForgotPassword={() => setRoute('forgot')} />;
}
