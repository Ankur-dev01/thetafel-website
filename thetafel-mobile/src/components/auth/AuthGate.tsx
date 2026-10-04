import { useEffect } from 'react';

import { useToast } from '@/components/composite';
import { attachAuthListener, useAuthStore } from '@/state/authStore';

import { AuthNavigator } from './AuthNavigator';
import { SessionRestoreSplash } from './SessionRestoreSplash';
import { VerifyEmailScreen } from './VerifyEmailScreen';

type Props = {
  children: React.ReactNode;
};

// Owns the auth boot sequence:
//   1. Attach onAuthStateChange listener.
//   2. Restore any persisted session from SecureStore.
//   3. Render Login / VerifyEmail / children based on status.
export function AuthGate({ children }: Props) {
  const status = useAuthStore((s) => s.status);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const previous = useAuthStore((s) => s.session);
  const toast = useToast();

  useEffect(() => {
    attachAuthListener();
    bootstrap();
  }, [bootstrap]);

  // Notify on unexpected sign-out (session expiry / server-side revocation).
  useEffect(() => {
    if (status === 'unauthenticated' && previous) {
      toast.show('Your session expired. Please sign in again.', 'info');
    }
    // We only care about the transition edge; `previous` is captured above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  if (status === 'initializing') return <SessionRestoreSplash />;
  if (status === 'unauthenticated') return <AuthNavigator />;
  if (status === 'awaiting_verification') return <VerifyEmailScreen />;
  return <>{children}</>;
}
