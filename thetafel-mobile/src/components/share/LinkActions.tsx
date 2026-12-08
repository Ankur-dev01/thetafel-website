// URL well + share/copy/QR buttons shown under each QR block on the Share
// screen and in the per-table QR sheet.

import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { fontFamily, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

type Props = {
  url: string;
  busy: 'copy' | 'shareUrl' | 'shareQr' | null;
  locked: boolean;
  onShare: () => void;
  onCopy: () => void;
  onShareQr: () => void;
  qrLabel?: string;
  a11y?: { share?: string; copy?: string; qr?: string };
};

export function LinkActions({ url, busy, locked, onShare, onCopy, onShareQr, qrLabel, a11y }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  return (
    <Card>
      <Text variant="overline" tone="muted">
        {t('share_ui.publicLink')}
      </Text>
      <View style={[styles.urlBox, { backgroundColor: semantic.bg.muted }]}>
        <Text selectable numberOfLines={2} style={[styles.url, { color: semantic.text.primary }]}>
          {url}
        </Text>
      </View>
      <View style={styles.actions}>
        <Button
          label={t('labels.shareLink')}
          icon="share"
          onPress={onShare}
          loading={busy === 'shareUrl'}
          disabled={locked}
          fullWidth
          size="lg"
          accessibilityLabel={a11y?.share}
        />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Button
              label={t('labels.copyLink')}
              icon="copy"
              variant="secondary"
              onPress={onCopy}
              loading={busy === 'copy'}
              disabled={locked}
              fullWidth
              accessibilityLabel={a11y?.copy}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label={qrLabel ?? t('share_ui.qrImage')}
              icon="download"
              variant="secondary"
              onPress={onShareQr}
              loading={busy === 'shareQr'}
              disabled={locked}
              fullWidth
              accessibilityLabel={a11y?.qr}
            />
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  urlBox: { marginTop: spacing.sm, padding: spacing.md, borderRadius: 16 },
  url: { fontFamily: fontFamily.mono, fontSize: 13, lineHeight: 19 },
  actions: { marginTop: spacing.lg, gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
});
