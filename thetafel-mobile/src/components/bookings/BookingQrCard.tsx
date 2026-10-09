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
import { Button, Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { bookingPublicUrlFor, useShare } from '@/hooks/useShare';
import { useT } from '@/i18n';

const QR_DARK = palette.earth;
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
  const svgRef = useRef<{ toDataURL: (cb: (data: string) => void) => void } | null>(null);
  const [busy, setBusy] = useState<'copy' | 'share' | 'open' | 'shareQr' | null>(null);

  const slug = share.slug;
  const url = slug ? bookingPublicUrlFor(slug, bookingRef) : null;

  if (!url) {
    return (
      <Card>
        <Text variant="overline" tone="muted">
          BOOKING LINK
        </Text>
        <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
          Booking link not available yet — your restaurant&rsquo;s public slug
          hasn&rsquo;t loaded. Pull to refresh.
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
        toast.show("Couldn't render the QR image just yet — try again.", 'error');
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
        dialogTitle: `Share booking QR${guestName ? ` for ${guestName}` : ''}`,
        UTI: 'public.png',
      });
      toast.show(tr('share_toasts.qrReady'), 'success');
    } catch {
      toast.show(tr('share_toasts.qrShareFailed'), 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.wrap}>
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
          Scan or tap to open this booking&rsquo;s confirmation page.
        </Text>
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          BOOKING LINK
        </Text>
        <Text
          variant="bodyStrong"
          selectable
          numberOfLines={2}
          style={styles.urlText}>
          {url}
        </Text>
        <Text tone="muted" variant="caption" style={{ marginTop: spacing.xs }}>
          Ref {bookingRef}
        </Text>
      </Card>

      <View style={styles.actions}>
        <Button
          label={tr("labels.shareLink")}
          onPress={handleShareLink}
          loading={busy === 'share'}
          disabled={busy !== null}
          fullWidth
          size="lg"
          accessibilityLabel={`Share booking link${guestName ? ` for ${guestName}` : ''}`}
        />
        <Button
          label={tr("labels.openLink")}
          variant="secondary"
          onPress={handleOpen}
          loading={busy === 'open'}
          disabled={busy !== null}
          fullWidth
          accessibilityLabel={`Open booking link${guestName ? ` for ${guestName}` : ''}`}
        />
        <Button
          label={tr("labels.copyLink")}
          variant="ghost"
          onPress={handleCopy}
          loading={busy === 'copy'}
          disabled={busy !== null}
          fullWidth
          accessibilityLabel={`Copy booking link${guestName ? ` for ${guestName}` : ''}`}
        />
        <Button
          label={tr("labels.downloadShareQr")}
          variant="ghost"
          onPress={handleShareQrImage}
          loading={busy === 'shareQr'}
          disabled={busy !== null}
          fullWidth
          accessibilityLabel={`Download or share booking QR${guestName ? ` for ${guestName}` : ''}`}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.lg,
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
