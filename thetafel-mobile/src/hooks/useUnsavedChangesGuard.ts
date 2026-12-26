// Asks before leaving a form with unsaved changes.
//
// Covers every way out of a stack screen: the header back button, the
// Android back button and the iOS swipe-back gesture. When the person picks
// "Discard", the original navigation action is replayed so they end up
// exactly where they were going.
//
// Screens pass `dirty` (the form differs from what was loaded). After a
// successful save the screen's own baseline catches up, so `dirty` turns
// false and leaving no longer asks.

import { useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { Alert } from 'react-native';

import { useT } from '@/i18n';

export function useUnsavedChangesGuard(dirty: boolean) {
  const navigation = useNavigation();
  const { t } = useT();

  usePreventRemove(dirty, ({ data }) => {
    Alert.alert(
      t('common.unsavedTitle'),
      t('common.unsavedBody'),
      [
        { text: t('common.keepEditing'), style: 'cancel' },
        {
          text: t('common.discard'),
          style: 'destructive',
          onPress: () => navigation.dispatch(data.action),
        },
      ],
      { cancelable: true },
    );
  });
}
