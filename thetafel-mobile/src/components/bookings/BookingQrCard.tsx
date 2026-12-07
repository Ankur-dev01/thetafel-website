// Booking-linked QR + public link card.
//
// Rendered inside BookingDetailScreen. Builds the REAL public confirmation
// URL via `bookingPublicUrlFor(slug, booking_ref)` — the same route the
// consumer-side confirmed page serves (`/<locale>/r/<slug>/book/confirmed?ref=…`).
// That page is a safe landing (ref-only lookup renders no PII without a
// magic-link token), so sharing / displaying it from the dashboard is OK.
//
// Note: this is a BOOKING QR, not a table QR. The two are distinct in both
// semantics and URL shape and must not be mixed.

import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Card, useToast } from '@/components/composite';
import { Icon } from '@/components/kit';
import { Button, Text } from '@/components/primitives';
import { fontFamily, radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { bookingPublicUrlFor, useShare } from '@/hooks/useShare';
import { useT } from '@/i18n';

const QR_DARK = '#101010';
const QR_LIGHT = '#ffffff';

const CACHE_DIR = (FileSystem as unknown as { cacheDirectory?: string })
  .cacheDirectory;

type Props = {
  bookingRef: string;
  guestName: string | null;
  size?: number;
};

export function BookingQrCard({ bookingRef, guestName, size = 200 }: Props) {
  const share = useShare();
  const toast = useToast();
  const { t: tr } = useT();
  const { semantic } = useTheme();
  const svgRef = useRef<{ toDataURL: (cb: (data: string) => void) => void } | null>(null);
  const [busy, setBusy] = useState<'copy' | 'share' | 'open' | 'shareQr' | null>(null);

  const slug = share.slug;
  const url = slug ? bookingPublicUrlFor(slug, bookingRef) : null;

  if (!url) {
    return (
      <Card>
        <Text variant="overline" tone="muted">
          {tr('bookings.bookingLink.overline')}
        </Text>
        <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
          {tr('bookings.qr.slugMissing')}
        </Text>
      </Card>
    );
  }

  async function handleCopy() {
    if (!url) return;
    setBusy('copy');
    try {
      await Clipboard.setStringAsync(url);
      toast.show(tr('bookings_toasts.linkCopied'), 'success');
    } catch {
      toast.show(tr('bookings_toasts.copyFailed'), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleShareLink() {
    if (!url) return;
    setBusy('share');
    try {
      const result = await Share.share({
        message: url,
        url: Platform.OS === 'ios' ? url : undefined,
      });
      if (result.action === Share.sharedAction) toast.show(tr('bookings_toasts.linkShared'), 'success');
    } catch {
      toast.show(tr('bookings_toasts.shareFailed'), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleOpen() {
    if (!url) return;
    setBusy('open');
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      toast.show(tr('bookings_toasts.openFailed'), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleShareQrImage() {
    if (!url) return;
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
        toast.show(tr('bookings.qr.renderFailed'), 'error');
        return;
      }
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        toast.show(tr('common_toasts.sharingUnavailable'), 'error');
        return;
      }
      if (!CACHE_DIR) {
        toast.show(tr('common_toasts.noCacheDir'), 'error');
        return;
      }
      const safeRef = bookingRef.replace(/\W+/g, '-');
      const path = `${CACHE_DIR}tafel-booking-${safeRef}-qr.png`;
      await FileSystem.writeAsStringAsync(path, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      await Sharing.shareAsync(path, {
        mimeType: 'image/png',
        dialogTitle: `${tr('bookings.qr.dialogTitle')}${guestName ? ` · ${guestName}` : ''}`,
        UTI: 'public.png',
      });
      toast.show(tr('share_toasts.qrReady'), 'success');
    } catch {
      toast.show(tr('share_toasts.qrShareFailed'), 'error');
    } finally {
      setBusy(null);
    }
  }

  const who = guestName ? ` · ${guestName}` : '';

  return (
    <Card style={styles.card}>
      <View style={styles.label}>
        <Icon name="qr" size={16} color={semantic.text.muted} />
        <Text variant="overline" tone="muted">
          {tr('bookings.bookingLink.overline')}
        </Text>
      </View>
      <View style={[styles.qrBox, { borderColor: semantic.border.default }]}>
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
        {tr('bookings.qr.helper')}
      </Text>

      <View style={[styles.urlBox, { backgroundColor: semantic.bg.muted }]}>
        <Text selectable numberOfLines={2} style={[styles.urlText, { color: semantic.text.primary }]}>
          {url}
        </Text>
        <Text tone="muted" style={styles.refText}>
          {tr('bookings.qr.ref', { ref: bookingRef })}
        </Text>
      </View>

      <View style={styles.actions}>
        <Button
          label={tr('labels.shareLink')}
          icon="share"
          onPress={handleShareLink}
          loading={busy === 'share'}
          disabled={busy !== null}
          fullWidth
          size="lg"
          accessibilityLabel={`${tr('bookings.qr.a11yShare')}${who}`}
        />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Button
              label={tr('labels.openLink')}
              icon="external"
              variant="secondary"
              onPress={handleOpen}
              loading={busy === 'open'}
              disabled={busy !== null}
              fullWidth
              accessibilityLabel={`${tr('bookings.qr.a11yOpen')}${who}`}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label={tr('labels.copyLink')}
              icon="copy"
              variant="secondary"
              onPress={handleCopy}
              loading={busy === 'copy'}
              disabled={busy !== null}
              fullWidth
              accessibilityLabel={`${tr('bookings.qr.a11yCopy')}${who}`}
            />
          </View>
        </View>
        <Button
          label={tr('labels.downloadShareQr')}
          icon="download"
          variant="ghost"
          onPress={handleShareQrImage}
          loading={busy === 'shareQr'}
          disabled={busy !== null}
          fullWidth
          accessibilityLabel={`${tr('bookings.qr.a11yQr')}${who}`}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'stretch',
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qrBox: {
    alignSelf: 'center',
    marginTop: spacing.lg,
    padding: spacing.sm,
    borderRadius: radius.row,
    borderWidth: 1,
    backgroundColor: '#ffffff',
  },
  helper: {
    marginTop: spacing.md,
    textAlign: 'center',
  },
  urlBox: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.input,
    gap: 4,
  },
  urlText: {
    fontFamily: fontFamily.mono,
    fontSize: 13,
    lineHeight: 18,
  },
  refText: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
  },
  actions: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
