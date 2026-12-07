import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Sheet } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

type Props = {
  visible: boolean;
  disabled?: boolean;
  onDismiss: () => void;
  onSettle: () => void;
  onWriteOff: () => void;
};

// Two-choice bottom sheet — Settle vs Write off. Permissions are enforced
// server-side; we surface both and let a FORBIDDEN turn into a toast.
export function TabActionsSheet({
  visible,
  disabled,
  onDismiss,
  onSettle,
  onWriteOff,
}: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={t("sheets.closeTab")}>
      <View style={{ gap: spacing.md }}>
        <Button
          label={t("tabs_fields.settlePaidAtTable")}
          icon="check"
          size="lg"
          onPress={onSettle}
          disabled={disabled}
          fullWidth
        />
        <Button
          label={t("tabs_fields.writeOff")}
          variant="destructive"
          icon="trash"
          size="lg"
          onPress={onWriteOff}
          disabled={disabled}
          fullWidth
        />
        <View style={styles.hint}>
          <Text tone="muted" variant="caption" style={{ textAlign: 'center' }}>
            No Mollie call is made here. Payment reconciliation runs
            separately in the accounting flow.
          </Text>
        </View>
        <Button label={t("common.cancel")} variant="ghost" onPress={onDismiss} fullWidth />
      </View>
    </Sheet>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  hint: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
    paddingTop: spacing.md,
  },
});
