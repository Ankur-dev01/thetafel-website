// Per-table QR card. Visual + action language mirrors VenueQrCard /
// ShareScreen (same QR style, same action buttons, same helper copy
// style). The parent is responsible for mounting / unmounting this card
// inside a Sheet, so the QR SVG only lives in the tree while visible.

import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Card, useToast } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { useT } from '@/i18n';

const QR_DARK = palette.earth;
const QR_LIGHT = '#ffffff';

const CACHE_DIR = (FileSystem as unknown as { cacheDirectory?: string })
  .cacheDirectory;

type Props = {
  tableLabel: string;
  zoneName: string;
  url: string;
  size?: number;
};

export type TableQrHandle = {
  toBase64: () => Promise<string | null>;
};

export const TableQrCard = forwardRef<TableQrHandle, Props>(function TableQrCard(
  { tableLabel, zoneName, url, size = 220 },
  ref,
) {
  const svgRef = useRef<{ toDataURL: (cb: (data: string) => void) => void } | null>(null);
  const toast = useToast();
  const { t } = useT();
  const [busy, setBusy] = useState<'copy' | 'shareUrl' | 'shareQr' | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      toBase64: () =>
        new Promise((resolve) => {
          const r = svgRef.current;
          if (!r?.toDataURL) {
            resolve(null);
            return;
          }
          try {
            r.toDataURL((data) => resolve(data));
          } catch {
            resolve(null);
          }
        }),
    }),
    [],
  );

  async function handleCopy() {
    setBusy('copy');
    try {
      await Clipboard.setStringAsync(url);
      toast.show(t('share_toasts.linkCopied'), 'success');
    } catch {
      toast.show(t('share_toasts.copyFailed'), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleShareUrl() {
    setBusy('shareUrl');
    try {
      const result = await Share.share({
        message: url,
        url: Platform.OS === 'ios' ? url : undefined,
      });
      if (result.action === Share.sharedAction) toast.show(t('share_toasts.linkShared'), 'success');
    } catch {
      toast.show(t('share_toasts.shareFailed'), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleShareQrImage() {
    setBusy('shareQr');
    try {
      const base64 = await new Promise<string | null>((resolve) => {
        const r = svgRef.current;
        if (!r?.toDataURL) return resolve(null);
        try {
          r.toDataURL((data) => resolve(data));
        } catch {
          resolve(null);
        }
      });
      if (!base64) {
        toast.show("Couldn't render the QR image just yet — try again.", 'error');
        return;
      }
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        toast.show(t('common_toasts.sharingUnavailable'), 'error');
        return;
      }
      if (!CACHE_DIR) {
        toast.show(t('common_toasts.noCacheDir'), 'error');
        return;
      }
      const path = `${CACHE_DIR}tafel-table-${tableLabel.replace(/\W+/g, '-')}-qr.png`;
      await FileSystem.writeAsStringAsync(path, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      await Sharing.shareAsync(path, {
        mimeType: 'image/png',
        dialogTitle: `Share QR for table ${tableLabel}`,
        UTI: 'public.png',
      });
      toast.show(t('share_toasts.qrReady'), 'success');
    } catch {
      toast.show(t('share_toasts.qrShareFailed'), 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text variant="overline" tone="muted">
          {zoneName.toUpperCase()}
        </Text>
        <Text variant="h2" style={styles.title} accessibilityRole="header">
          Table {tableLabel}
        </Text>
      </View>

      <Card style={styles.qrCard}>
        <View style={styles.qrBox}>
          <QRCode
            value={url}
            size={size}
            color={QR_DARK}
            backgroundColor={QR_LIGHT}
            ecl="M"
            quietZone={12}
            getRef={(c) => {
              svgRef.current = c;
            }}
          />
        </View>
        <Text tone="secondary" variant="caption" style={styles.helper}>
          Guests at this table scan to open the live menu.
        </Text>
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          PUBLIC LINK
        </Text>
        <Text
          variant="bodyStrong"
          selectable
          style={styles.urlText}
          numberOfLines={2}>
          {url}
        </Text>
      </Card>

      <View style={styles.actions}>
        <Button
          label={t("labels.shareLink")}
          onPress={handleShareUrl}
          loading={busy === 'shareUrl'}
          disabled={busy !== null}
          fullWidth
          size="lg"
          accessibilityLabel={`Share menu link for table ${tableLabel}`}
        />
        <Button
          label={t("labels.copyLink")}
          variant="secondary"
          onPress={handleCopy}
          loading={busy === 'copy'}
          disabled={busy !== null}
          fullWidth
          accessibilityLabel={`Copy menu link for table ${tableLabel}`}
        />
        <Button
          label={t("labels.downloadShareQr")}
          variant="ghost"
          onPress={handleShareQrImage}
          loading={busy === 'shareQr'}
          disabled={busy !== null}
          fullWidth
          accessibilityLabel={`Download or share QR image for table ${tableLabel}`}
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.lg,
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    // kept consistent with ShareScreen's title weight
  },
  qrCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  qrBox: {
    padding: spacing.md,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    shadowColor: palette.earth,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 3,
  },
  helper: {
    marginTop: spacing.md,
    textAlign: 'center',
  },
  urlText: {
    marginTop: spacing.xs,
  },
  actions: {
    gap: spacing.md,
  },
});
