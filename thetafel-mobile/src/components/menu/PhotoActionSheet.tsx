import * as ImagePicker from 'expo-image-picker';
import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Sheet, useToast } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { PHOTO_MIN_DIMENSION } from '@/lib/menu/validation';

import type { PhotoAsset } from '@/api/menu';
import { useT } from '@/i18n';

type Props = {
  visible: boolean;
  hasExistingPhoto: boolean;
  onDismiss: () => void;
  onPicked: (asset: PhotoAsset) => void;
  onDeleteExisting: () => void;
  submitting?: boolean;
};

// Wraps expo-image-picker for camera + library. Never uploads directly — it
// hands the picked asset back to the caller, which shrinks and uploads it.
export function PhotoActionSheet({
  visible,
  hasExistingPhoto,
  onDismiss,
  onPicked,
  onDeleteExisting,
  submitting,
}: Props) {
  const { t } = useT();
  const toast = useToast();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  async function pickFromLibrary() {
    // APP-12: a native picker/camera failure (no camera, OS error) used to be
    // an unhandled rejection; show a toast instead.
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        toast.show(t('menu_toasts.libraryPermission'), 'error');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.9,
        exif: false,
      });
      handleResult(result);
    } catch {
      toast.show(t('errors.generic'), 'error');
    }
  }

  async function pickFromCamera() {
    // APP-12: a native picker/camera failure (no camera, OS error) used to be
    // an unhandled rejection; show a toast instead.
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        toast.show(t('menu_toasts.cameraPermission'), 'error');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.9,
        exif: false,
      });
      handleResult(result);
    } catch {
      toast.show(t('errors.generic'), 'error');
    }
  }

  function handleResult(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    // The bytes are re-encoded to a ≤1600 px JPEG before upload
    // (lib/menu/preparePhoto.ts), so HEIC and oversized photos are fine here.
    onPicked({
      uri: asset.uri,
      mime: asset.mimeType ?? 'image/jpeg',
      fileName: asset.fileName ?? undefined,
    });
  }

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t("sheets_more.itemPhoto")}
      subtitle={
        hasExistingPhoto ? t('menu_photo.subtitleReplace') : t('menu_photo.subtitleAdd')
      }
      dismissible={!submitting}>
      <View style={{ gap: spacing.md }}>
        <Button
          label={submitting ? t('common.working') : t('menu_photo.takePhoto')}
          onPress={pickFromCamera}
          disabled={submitting}
          fullWidth
        />
        <Button
          label={t("labels.chooseFromLibrary")}
          variant="secondary"
          onPress={pickFromLibrary}
          disabled={submitting}
          fullWidth
        />

        {hasExistingPhoto ? (
          <Button
            label={t("labels.deletePhoto")}
            variant="destructive"
            onPress={onDeleteExisting}
            disabled={submitting}
            fullWidth
          />
        ) : null}

        <View style={styles.hintWrap}>
          <Text tone="muted" variant="caption" style={{ textAlign: 'center' }}>
            {t('menu_photo.hint', { minPx: PHOTO_MIN_DIMENSION })}
          </Text>
        </View>

        <Button label={t("common.cancel")} variant="ghost" onPress={onDismiss} fullWidth />
      </View>
    </Sheet>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  hintWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
    paddingTop: spacing.md,
  },
});
