// "Download all" action for the per-table QR section.
//
// Mounts a hidden set of QR SVGs for every QR-enabled table that has a
// token, extracts each one's PNG via the svg ref's toDataURL callback,
// builds a .zip archive (uncompressed STORE method — plenty for already-
// compressed PNGs) using `src/lib/zip.ts`, and hands the file to the OS
// share sheet. "Download" on iOS/Android lands in the share sheet's
// "Save to Files" / "Save to Device" actions.

import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { useToast } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { base64ToBytes, buildZip, bytesToBase64 } from '@/lib/zip';

import type { TableQrGroup } from '@/hooks/useTableQrLinks';

type SvgRef = { toDataURL: (cb: (data: string) => void) => void } | null;

const CACHE_DIR = (FileSystem as unknown as { cacheDirectory?: string })
  .cacheDirectory;

type Props = {
  groups: TableQrGroup[];
  totalWithToken: number;
};

export function DownloadAllTableQrs({ groups, totalWithToken }: Props) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  // Mount the hidden QR codes only while the user is downloading, then
  // unmount so the SVGs don't live in the tree permanently.
  const [staging, setStaging] = useState(false);
  const refs = useRef<Record<string, SvgRef>>({});

  const eligible = groups
    .flatMap((g) => g.tables.map((t) => ({ ...t, zoneName: g.zoneName })))
    .filter((t) => t.publicUrl !== null);

  async function handleDownload() {
    if (busy || eligible.length === 0) return;
    setBusy(true);
    try {
      if (!CACHE_DIR) {
        toast.show('Temporary storage is not available on this device.', 'error');
        return;
      }
      refs.current = {};
      setStaging(true);
      // Wait for the hidden QRCodes to mount and their refs to settle.
      await new Promise((r) => setTimeout(r, 400));

      const entries: { name: string; data: Uint8Array }[] = [];
      for (const t of eligible) {
        const svg = refs.current[t.tableId];
        if (!svg?.toDataURL) continue;
        const base64 = await new Promise<string | null>((resolve) => {
          try {
            svg.toDataURL((d) => resolve(d));
          } catch {
            resolve(null);
          }
        });
        if (!base64) continue;
        const safeZone = t.zoneName.replace(/\W+/g, '-');
        const safeLabel = t.label.replace(/\W+/g, '-');
        entries.push({
          name: `${safeZone}-table-${safeLabel}.png`,
          data: base64ToBytes(base64),
        });
      }
      if (entries.length === 0) {
        toast.show('Could not render any QR codes just yet — try again.', 'error');
        return;
      }

      const zipBytes = buildZip(entries);
      const zipBase64 = bytesToBase64(zipBytes);
      const path = `${CACHE_DIR}tafel-table-qrs.zip`;
      await FileSystem.writeAsStringAsync(path, zipBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const available = await Sharing.isAvailableAsync();
      if (!available) {
        toast.show('Sharing is not available on this device.', 'error');
        return;
      }
      await Sharing.shareAsync(path, {
        mimeType: 'application/zip',
        dialogTitle: 'Save or share all table QR codes',
        UTI: 'public.zip-archive',
      });
      toast.show(`Packed ${entries.length} QR code${entries.length === 1 ? '' : 's'}.`, 'success');
    } catch {
      toast.show('Could not package the QR codes.', 'error');
    } finally {
      setStaging(false);
      setBusy(false);
    }
  }

  if (totalWithToken === 0) return null;

  return (
    <View style={styles.wrap}>
      <Button
        label={busy ? 'Packaging…' : `Download all (${totalWithToken})`}
        variant="secondary"
        onPress={handleDownload}
        loading={busy}
        disabled={busy}
        fullWidth
        accessibilityLabel="Download all table QR codes as a zip file"
      />
      <Text tone="muted" variant="caption" style={styles.hint}>
        One PNG per QR-ready table, packed into a .zip you can save or share.
      </Text>

      {staging ? (
        <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden>
          {eligible.map((t) => (
            <QRCode
              key={t.tableId}
              value={t.publicUrl!}
              size={320}
              color={palette.earth}
              backgroundColor="#ffffff"
              ecl="M"
              quietZone={16}
              getRef={(c) => {
                refs.current[t.tableId] = c as SvgRef;
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  hint: {
    textAlign: 'center',
  },
  hidden: {
    position: 'absolute',
    opacity: 0,
    left: -10000,
    top: -10000,
    width: 320,
    height: 320,
  },
});
