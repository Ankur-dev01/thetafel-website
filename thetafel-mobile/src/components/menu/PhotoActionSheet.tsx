import * as ImagePicker from 'expo-image-picker';
import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Sheet } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import {
  PHOTO_ALLOWED_MIME,
  PHOTO_MAX_BYTES,
  PHOTO_MIN_DIMENSION,
} from '@/lib/menu/validation';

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
// hands the picked asset back to the caller for the actual POST.
export function PhotoActionSheet({
  visible,
  hasExistingPhoto,
  onDismiss,
  onPicked,
  onDeleteExisting,
  submitting,
}: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  async function pickFromLibrary() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.9,
      exif: false,
    });
    handleResult(result);
  }

  async function pickFromCamera() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.9,
      exif: false,
    });
    handleResult(result);
  }

  function handleResult(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    // Server accepts jpeg/png/webp. iOS cameras can report `image/heic`
    // (and the asset's actual bytes may still be HEIC when `allowsEditing`
    // is skipped on some devices) — coerce anything unsupported to JPEG so
    // the multipart upload matches what processPhoto will accept.
    const rawMime = asset.mimeType ?? '';
    const mime =
      rawMime === 'image/jpeg' || rawMime === 'image/png' || rawMime === 'image/webp'
        ? rawMime
        : 'image/jpeg';
    // Keep file extension in sync with the declared mime; server reads from
    // the buffer but the shape {uri,type,name} must agree for RN FormData.
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const fileName = asset.fileName && /\.(jpe?g|png|webp)$/i.test(asset.fileName)
      ? asset.fileName
      : `photo.${ext}`;
    onPicked({
      uri: asset.uri,
      mime,
      fileName,
    });
  }

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t("sheets_more.itemPhoto")}
      subtitle={
        hasExistingPhoto
          ? 'Replace or delete the current photo.'
          : 'Take a photo or pick one from your library.'
      }
      dismissible={!submitting}>
      <View style={{ gap: spacing.md }}>
        <Button
          label={submitting ? 'Working…' : 'Take photo'}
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
            {PHOTO_ALLOWED_MIME.map((m) => m.split('/')[1].toUpperCase()).join(', ')} ·{' '}
            up to {Math.round(PHOTO_MAX_BYTES / (1024 * 1024))} MB · min {PHOTO_MIN_DIMENSION}px shortest side.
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
