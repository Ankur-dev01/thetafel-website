import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useToast } from '@/components/composite';
import {
  attachPushTapListener,
  attachPushTokenListener,
  initPush,
  onAuthOrMeChanged,
  registerCurrentToken,
  setKitchenForegroundSilence,
} from '@/lib/push';
import { attachAuthListener, useAuthStore } from '@/state/authStore';
import { useMeStore } from '@/state/meStore';
import { useT } from '@/i18n';

import { AuthNavigator } from './AuthNavigator';
import { PushPermissionGate } from './PushPermissionGate';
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
  const { t } = useT();
  const loadMe = useMeStore((s) => s.load);
  const resetMe = useMeStore((s) => s.reset);
  const meStatus = useMeStore((s) => s.status);
  const isKitchen = useMeStore((s) => s.data?.kitchen_mode === true);

  useEffect(() => {
    attachAuthListener();
    // Push channels + listeners are process-level — safe to attach once
    // on mount. They no-op on unsupported runtimes.
    void initPush();
    attachPushTapListener();
    attachPushTokenListener();
    bootstrap();
  }, [bootstrap]);

  // Flush any tap that arrived before auth / me were ready; also upsert
  // the token on every signed-in app start.
  useEffect(() => {
    onAuthOrMeChanged();
    if (status === 'authenticated' && meStatus === 'ready') {
      void registerCurrentToken();
    }
  }, [status, meStatus]);

  // Kitchen role: keep the OS banner silent in the foreground so we don't
  // double up on the in-app chime (contract §5.7 / Unit 1 §7).
  useEffect(() => {
    setKitchenForegroundSilence(!!isKitchen);
  }, [isKitchen]);

  // Notify on unexpected sign-out (session expiry / server-side revocation).
  useEffect(() => {
    if (status === 'unauthenticated' && previous) {
      toast.show(t('common_toasts.sessionExpired'), 'info');
    }
    // We only care about the transition edge; `previous` is captured above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // Load /me once auth is confirmed; clear it on sign-out. Also refresh on
  // foreground so the tab bar / role / plan stay honest after a long sleep.
  useEffect(() => {
    if (status === 'authenticated') {
      void loadMe();
      const sub = AppState.addEventListener('change', (next) => {
        if (next === 'active') void loadMe();
      });
      return () => sub.remove();
    }
    if (status === 'unauthenticated') {
      resetMe();
    }
    return;
  }, [status, loadMe, resetMe]);

  if (status === 'initializing') return <SessionRestoreSplash />;
  if (status === 'unauthenticated') return <AuthNavigator />;
  if (status === 'awaiting_verification') return <VerifyEmailScreen />;
  return (
    <>
      {children}
      <PushPermissionGate />
    </>
  );
}
