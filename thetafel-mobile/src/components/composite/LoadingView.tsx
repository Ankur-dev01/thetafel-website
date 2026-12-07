import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View, type ViewStyle } from 'react-native';

import { Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';

type Props = {
  label?: string;
  style?: ViewStyle;
};

// Centered loading state. Used by inner screens so the spinner sits in the
// middle of the available content area, respecting the bottom-tab safe-area.
export function LoadingView({ label, style }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const bottomInset = useBottomContentInset();
  return (
    <View style={[styles.wrap, { paddingBottom: bottomInset }, style]}>
      <ActivityIndicator color={semantic.accent.primary} size="large" />
      {label ? (
        <Text tone="secondary" style={styles.label}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: semantic.bg.default,
    gap: spacing.sm,
  },
  label: {
    marginTop: spacing.sm,
  },
});
