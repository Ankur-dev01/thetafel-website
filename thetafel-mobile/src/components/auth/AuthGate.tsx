import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useToast } from '@/components/composite';
import {
  attachPushTapListener,
  attachPushTokenListener,
  initPush,
  onAuthOrMeChanged,
  registerCurrentToken,
} from '@/lib/push';
import { useMeRetry } from '@/hooks/useMeRetry';
import { useWarmScreens } from '@/hooks/useWarmScreens';
import { clearScreens } from '@/lib/screenCache';
import { useOrderAlertSetup } from '@/hooks/useOrderAlertSetup';
import { attachAuthListener, useAuthStore } from '@/state/authStore';
import { useMeStore } from '@/state/meStore';
import { useMenuStore } from '@/state/menuStore';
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

  // APP-11: repeating in-app chime for new orders (kitchen: on by default).
  // While it is on, a foreground order push stays silent so sounds never
  // double up.
  useOrderAlertSetup();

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
      const userId = useAuthStore.getState().session?.user.id;
      if (userId) void useMeStore.getState().restore(userId);
      void loadMe();
      const sub = AppState.addEventListener('change', (next) => {
        if (next === 'active') void loadMe();
      });
      return () => sub.remove();
    }
    if (status === 'unauthenticated') {
      resetMe();
      // Drop the shared menu cache so the next account never sees it.
      useMenuStore.getState().reset();
      clearScreens();
    }
    return;
  }, [status, loadMe, resetMe]);

  // A failed /me load is tried again by itself (app opened without internet).
  useMeRetry(status === 'authenticated');

  // The other tabs load in the background, so they open without waiting.
  useWarmScreens(status === 'authenticated');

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
