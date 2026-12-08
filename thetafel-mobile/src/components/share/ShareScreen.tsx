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

import { Card, ErrorState, useToast } from '@/components/composite';
import { ScreenHeader } from '@/components/shell';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useShare } from '@/hooks/useShare';

import { LinkActions } from './LinkActions';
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
        toast.show(t('share_ui.renderNotReady'), 'error');
        return;
      }
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        toast.show(t('share_ui.imageUnavailable'), 'info');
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
      <View style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          showBack
          title={t('share.title')}
          subtitle={t('share.subtitle')}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: bottomInset }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={share.loading && share.slug !== null}
            onRefresh={share.refresh}
            tintColor={semantic.accent.primary}
            colors={[semantic.accent.primary]}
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
            <VenueQrCard
              ref={qrRef}
              url={url}
              eyebrow={t('share_ui.booking')}
              title={t('share_ui.bookingTitle')}
            />
            <LinkActions
              url={url}
              busy={busy === 'copy' || busy === 'shareUrl' || busy === 'shareQr' ? busy : null}
              locked={busy !== null}
              onShare={() => handleShareUrl()}
              onCopy={() => handleCopy()}
              onShareQr={() => handleShareQrImage()}
            />

            {takeawayUrl ? (
              <>
                <VenueQrCard
                  ref={takeawayQrRef}
                  url={takeawayUrl}
                  eyebrow={t('share_ui.takeaway')}
                  title={t('share_ui.takeawayTitle')}
                  helper={t('share.takeawayQrHelper')}
                />
                <LinkActions
                  url={takeawayUrl}
                  busy={
                    busy === 'copy:takeaway'
                      ? 'copy'
                      : busy === 'shareUrl:takeaway'
                        ? 'shareUrl'
                        : busy === 'shareQr:takeaway'
                          ? 'shareQr'
                          : null
                  }
                  locked={busy !== null}
                  onShare={() => handleShareUrl(takeawayUrl, true)}
                  onCopy={() => handleCopy(takeawayUrl, true)}
                  onShareQr={() => handleShareQrImage(true)}
                />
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
});
