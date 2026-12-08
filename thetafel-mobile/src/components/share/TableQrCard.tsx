// Per-table QR card. Visual + action language mirrors VenueQrCard /
// ShareScreen (same QR style, same action buttons, same helper copy
// style). The parent is responsible for mounting / unmounting this card
// inside a Sheet, so the QR SVG only lives in the tree while visible.

import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';

import { useToast } from '@/components/composite';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';

import { LinkActions } from './LinkActions';
import { VenueQrCard, type VenueQrHandle } from './VenueQrCard';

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
  const qrRef = useRef<VenueQrHandle>(null);
  const toast = useToast();
  const { t } = useT();
  const [busy, setBusy] = useState<'copy' | 'shareUrl' | 'shareQr' | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      toBase64: async () => (await qrRef.current?.toBase64()) ?? null,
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
      const base64 = (await qrRef.current?.toBase64()) ?? null;
      if (!base64) {
        toast.show(t('share_ui.renderNotReady'), 'error');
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
        dialogTitle: t('share_ui.tableDialog', { label: tableLabel }),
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
      <VenueQrCard
        ref={qrRef}
        url={url}
        size={size}
        eyebrow={zoneName}
        title={t('share_ui.table', { label: tableLabel })}
        helper={t('share_ui.tableHelper')}
      />
      <LinkActions
        url={url}
        busy={busy}
        locked={busy !== null}
        onShare={handleShareUrl}
        onCopy={handleCopy}
        onShareQr={handleShareQrImage}
        a11y={{
          share: t('share_ui.a11yShare', { label: tableLabel }),
          copy: t('share_ui.a11yCopy', { label: tableLabel }),
          qr: t('share_ui.a11yQr', { label: tableLabel }),
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.lg,
  },
});
