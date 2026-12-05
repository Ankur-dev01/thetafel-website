import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useMemo, useRef, useState } from 'react';
import {
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, ErrorState, useToast } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { ScreenHeader } from '@/components/shell';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useShare } from '@/hooks/useShare';

import { ShareSkeleton } from './ShareSkeleton';
import { TableQrListSection } from './TableQrListSection';
import { VenueQrCard, type VenueQrHandle } from './VenueQrCard';
import { errorMessage } from '@/lib/apiErrors';

// Filesystem prefix for the temp QR PNG we hand to expo-sharing. Using the
// cache directory keeps the app's document store clean.
const CACHE_DIR = (FileSystem as unknown as { cacheDirectory?: string })
  .cacheDirectory;

export function ShareScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const share = useShare();
  const toast = useToast();
  const qrRef = useRef<VenueQrHandle>(null);
  const takeawayQrRef = useRef<VenueQrHandle>(null);
  type BusyKey = 'copy' | 'shareUrl' | 'shareQr';
  const [busy, setBusy] = useState<BusyKey | `${BusyKey}:takeaway` | null>(null);
  const bottomInset = useBottomContentInset();

  const url = share.venueUrl;
  const takeawayUrl = share.takeawayUrl;

  async function handleShareUrl(link: string | null = url, takeaway = false) {
    if (!link) return;
    setBusy(takeaway ? 'shareUrl:takeaway' : 'shareUrl');
    try {
      const result = await Share.share({
        message: link,
        url: Platform.OS === 'ios' ? link : undefined,
      });
      if (result.action === Share.sharedAction) {
        toast.show(t('share_toasts.linkShared'), 'success');
      }
    } catch {
      toast.show(t('share_toasts.shareFailed'), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleCopy(link: string | null = url, takeaway = false) {
    if (!link) return;
    setBusy(takeaway ? 'copy:takeaway' : 'copy');
    try {
      await Clipboard.setStringAsync(link);
      toast.show(t('share_toasts.linkCopied'), 'success');
    } catch {
      toast.show(t('share_toasts.copyFailed'), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleShareQrImage(takeaway = false) {
    if (!(takeaway ? takeawayUrl : url)) return;
    setBusy(takeaway ? 'shareQr:takeaway' : 'shareQr');
    try {
      const base64 = await (takeaway ? takeawayQrRef : qrRef).current?.toBase64();
      if (!base64) {
        toast.show("Couldn't render the QR image just yet — try again.", 'error');
        return;
      }
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        toast.show(
          'Image sharing is not available on this device — use "Share link" instead.',
          'info',
        );
        return;
      }
      if (!CACHE_DIR) {
        toast.show(t('common_toasts.noTempStorage'), 'error');
        return;
      }
      // Write to cache, then hand off to native share. Nothing persists in
      // app-owned storage.
      const path = `${CACHE_DIR}${takeaway ? 'tafel-takeaway-qr.png' : 'tafel-share-qr.png'}`;
      await FileSystem.writeAsStringAsync(path, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      await Sharing.shareAsync(path, {
        mimeType: 'image/png',
        dialogTitle: takeaway ? t('share.takeawayDialogTitle') : t('share.dialogTitle'),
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
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          showBack
          eyebrow={t('shell.eyebrow')}
          title={t('share.title')}
          subtitle={t('share.subtitle')}
        />
      </SafeAreaView>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: bottomInset }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={share.loading && share.slug !== null}
            onRefresh={share.refresh}
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {share.source === 'fixture' ? <DevFixtureBanner /> : null}

        {share.loading && !share.slug ? (
          <ShareSkeleton />
        ) : share.error || !url ? (
          <Card>
            <ErrorState
              title={t("empty.shareNotConnected")}
              message={errorMessage(share.error, t)}
              onRetry={share.refresh}
            />
          </Card>
        ) : (
          <>
            <VenueQrCard ref={qrRef} url={url} />

            <Card>
              <Text variant="overline" tone="muted">
                PUBLIC LINK
              </Text>
              <Text
                variant="bodyStrong"
                selectable
                style={{ marginTop: spacing.xs }}
                numberOfLines={2}>
                {url}
              </Text>
            </Card>

            <View style={styles.actions}>
              <Button
                label={t("labels.shareLink")}
                onPress={() => handleShareUrl()}
                loading={busy === 'shareUrl'}
                disabled={busy !== null}
                fullWidth
                size="lg"
              />
              <Button
                label={t("labels.copyLink")}
                variant="secondary"
                onPress={() => handleCopy()}
                loading={busy === 'copy'}
                disabled={busy !== null}
                fullWidth
              />
              <Button
                label={t("labels.shareQrImage")}
                variant="ghost"
                onPress={() => handleShareQrImage()}
                loading={busy === 'shareQr'}
                disabled={busy !== null}
                fullWidth
              />
            </View>

            {takeawayUrl ? (
              <>
                <Text variant="overline" tone="muted" style={{ marginTop: spacing.lg }}>
                  {t('share.takeawayHeading')}
                </Text>
                <VenueQrCard
                  ref={takeawayQrRef}
                  url={takeawayUrl}
                  helper={t('share.takeawayQrHelper')}
                />
                <Card>
                  <Text
                    variant="bodyStrong"
                    selectable
                    numberOfLines={2}>
                    {takeawayUrl}
                  </Text>
                </Card>
                <View style={styles.actions}>
                  <Button
                    label={t('labels.shareLink')}
                    onPress={() => handleShareUrl(takeawayUrl, true)}
                    loading={busy === 'shareUrl:takeaway'}
                    disabled={busy !== null}
                    fullWidth
                    size="lg"
                  />
                  <Button
                    label={t('labels.copyLink')}
                    variant="secondary"
                    onPress={() => handleCopy(takeawayUrl, true)}
                    loading={busy === 'copy:takeaway'}
                    disabled={busy !== null}
                    fullWidth
                  />
                  <Button
                    label={t('labels.shareQrImage')}
                    variant="ghost"
                    onPress={() => handleShareQrImage(true)}
                    loading={busy === 'shareQr:takeaway'}
                    disabled={busy !== null}
                    fullWidth
                  />
                </View>
              </>
            ) : null}

            <TableQrListSection />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  actions: {
    gap: spacing.md,
  },
});
