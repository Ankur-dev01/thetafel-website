// Per-device notification preferences (new-order sound + haptics), shared by
// the Settings screen and the order-alert controller so a toggle takes effect
// at once everywhere. Persisted with AsyncStorage: a device preference, not
// restaurant data, so it never touches the API.
//
// APP-11: the new-order sound has no stored value until the user touches the
// toggle; until then the default depends on the role — ON for kitchen staff
// (a cook a few metres away must hear new orders), OFF for everyone else
// (they get the normal push). The older PRD said "off by default"; changed at
// Ankur's request.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const CHIME_KEY = 'tafel.prefs.chimeEnabled';
const HAPTICS_KEY = 'tafel.prefs.hapticsEnabled';

type PrefsState = {
  loaded: boolean;
  /** null = never set on this device → role default applies. */
  chimeStored: boolean | null;
  hapticsEnabled: boolean;
  load: () => Promise<void>;
  setChime: (value: boolean) => void;
  setHaptics: (value: boolean) => void;
};

let loading: Promise<void> | null = null;

export const useNotificationPrefsStore = create<PrefsState>((set) => ({
  loaded: false,
  chimeStored: null,
  hapticsEnabled: true,
  load: () => {
    loading ??= (async () => {
      try {
        const [chimeRaw, hapticsRaw] = await Promise.all([
          AsyncStorage.getItem(CHIME_KEY),
          AsyncStorage.getItem(HAPTICS_KEY),
        ]);
        set({
          chimeStored: chimeRaw == null ? null : chimeRaw === '1',
          hapticsEnabled: hapticsRaw == null ? true : hapticsRaw === '1',
        });
      } catch {
        // keep defaults
      } finally {
        set({ loaded: true });
      }
    })();
    return loading;
  },
  setChime: (value) => {
    set({ chimeStored: value });
    AsyncStorage.setItem(CHIME_KEY, value ? '1' : '0').catch(() => {});
  },
  setHaptics: (value) => {
    set({ hapticsEnabled: value });
    AsyncStorage.setItem(HAPTICS_KEY, value ? '1' : '0').catch(() => {});
  },
}));

/** The effective new-order sound setting for this device and role. */
export function effectiveChimeEnabled(chimeStored: boolean | null, isKitchen: boolean): boolean {
  return chimeStored ?? isKitchen;
}
