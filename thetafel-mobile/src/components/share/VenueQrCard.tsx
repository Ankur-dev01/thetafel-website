import { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import QRCode from 'react-native-qrcode-svg';

import { Icon } from '@/components/kit';
import { Text } from '@/components/primitives';
import { fontFamily, radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

// Brandbook neutrals: near-black modules on white. No blue, no teal.
const QR_DARK = '#101010';
const QR_LIGHT = '#ffffff';

type Props = {
  url: string;
  size?: number;
  /** Small orange mono line above the title. */
  eyebrow?: string;
  /** Condensed caps title. */
  title?: string;
  /** Caption under the QR; defaults to the booking caption. */
  helper?: string;
};

export type VenueQrHandle = {
  toBase64: () => Promise<string | null>;
};

/**
 * Ink hero block with the QR on a white tile (redesign). The QR is rendered
 * client-side from the URL. `toBase64()` gives the parent a base64 PNG via
 * react-native-qrcode-svg's `getRef().toDataURL()` so it can be written to a
 * temp file and shared via expo-sharing.
 */
export const VenueQrCard = forwardRef<VenueQrHandle, Props>(function VenueQrCard(
  { url, size = 220, eyebrow, title, helper },
  ref,
) {
  const { t } = useT();
  const { isDark } = useTheme();
  const svgRef = useRef<{ toDataURL: (cb: (data: string) => void) => void } | null>(null);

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

  return (
    <View style={[styles.card, isDark && styles.darkEdge]}>
      {eyebrow || title ? (
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            {eyebrow ? (
              <Text style={styles.eyebrow} numberOfLines={1}>
                {eyebrow}
              </Text>
            ) : null}
            {title ? (
              <Text variant="h1" style={styles.title} numberOfLines={2} accessibilityRole="header">
                {title}
              </Text>
            ) : null}
          </View>
          <View style={styles.badge}>
            <Icon name="qr" size={22} color="#101010" />
          </View>
        </View>
      ) : null}
      <Animated.View entering={FadeIn.duration(260)} style={styles.qrBox}>
        <QRCode
          value={url}
          size={size}
          color={QR_DARK}
          backgroundColor={QR_LIGHT}
          ecl="M"
          quietZone={10}
          getRef={(c) => {
            svgRef.current = c;
          }}
        />
      </Animated.View>
      <Text variant="caption" style={styles.helper}>
        {/* /r/<slug> opens the booking page (or ordering); there is no view-only menu (APP-8). */}
        {helper ?? t('share.qrHelper')}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#101010',
    borderRadius: radius.card,
    padding: spacing.xl,
    alignItems: 'center',
  },
  darkEdge: { borderWidth: 1, borderColor: 'rgba(255,246,236,0.10)' },
  head: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  eyebrow: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    letterSpacing: 0.6,
    color: '#ff8d34',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  title: { color: '#fff6ec' },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ff6e0d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrBox: {
    padding: spacing.sm,
    borderRadius: 22,
    backgroundColor: '#ffffff',
  },
  helper: {
    marginTop: spacing.lg,
    textAlign: 'center',
    color: '#fff6ec',
    opacity: 0.72,
  },
});
