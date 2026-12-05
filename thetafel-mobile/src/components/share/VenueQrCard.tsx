import { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { useT } from '@/i18n';

// Tafel brand tone: near-black modules on a warm cream background per the
// Brandbook neutral system. No blue, no teal, no neon.
// (dark: #101010 · palette.earth, light: #ffffff)
const QR_DARK = palette.earth;
const QR_LIGHT = '#ffffff';

type Props = {
  url: string;
  size?: number;
  /** Caption under the QR; defaults to the booking caption. */
  helper?: string;
};

export type VenueQrHandle = {
  toBase64: () => Promise<string | null>;
};

/**
 * QR is rendered client-side from the venue URL. `toBase64()` gives the
 * parent screen a base64 PNG string (via react-native-qrcode-svg's
 * `getRef().toDataURL()` bridge) so it can be written to a temp file and
 * shared via expo-sharing.
 */
export const VenueQrCard = forwardRef<VenueQrHandle, Props>(function VenueQrCard(
  { url, size = 240, helper },
  ref,
) {
  const { t } = useT();
  // The library types `getRef` as returning "any"; we narrow at call time.
  const svgRef = useRef<{ toDataURL: (cb: (data: string) => void) => void } | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      toBase64: () =>
        new Promise((resolve) => {
          const ref = svgRef.current;
          if (!ref?.toDataURL) {
            resolve(null);
            return;
          }
          try {
            ref.toDataURL((data) => resolve(data));
          } catch {
            resolve(null);
          }
        }),
    }),
    [],
  );

  return (
    <Card style={styles.card}>
      <View style={styles.qrWrap}>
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
      </View>
      <Text tone="secondary" variant="caption" style={styles.helper}>
        {/* /r/<slug> opens the booking page (or ordering); there is no view-only menu (APP-8). */}
        {helper ?? t('share.qrHelper')}
      </Text>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  qrWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrBox: {
    padding: spacing.md,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    // subtle warm shadow to feel premium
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
});
