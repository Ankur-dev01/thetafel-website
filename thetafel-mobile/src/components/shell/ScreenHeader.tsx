import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';

import { Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

type Props = ViewProps & {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  // When true, renders an orange back arrow above the title that pops the
  // nav stack. Match of the Booking Rules reference pattern for inner
  // screens that hide the Stack header (e.g. Analytics).
  showBack?: boolean;
  onBack?: () => void;
};

// Consistent top-of-screen header used by tab landing screens.
// Detail screens use the native Stack header instead of this component.
export function ScreenHeader({
  eyebrow,
  title,
  subtitle,
  trailing,
  showBack,
  onBack,
  style,
  ...rest
}: Props) {
  const { semantic } = useTheme();
  const { t } = useT();
  return (
    <View
      style={[styles.wrap, { backgroundColor: semantic.bg.default }, style]}
      {...rest}>
      {showBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          hitSlop={12}
          onPress={() => {
            if (onBack) {
              onBack();
              return;
            }
            if (router.canGoBack()) {
              router.back();
            }
          }}
          style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}>
          <SymbolView
            name={{ ios: 'chevron.backward', android: 'chevron_left', web: 'chevron_left' }}
            size={22}
            tintColor={palette.amber}
          />
        </Pressable>
      ) : null}
      <View style={styles.body}>
        <View style={{ flex: 1 }}>
          {eyebrow ? (
            <Text variant="overline" tone="accent" style={{ marginBottom: spacing.xs }}>
              {eyebrow}
            </Text>
          ) : null}
          <Text variant="h1">{title}</Text>
          {subtitle ? (
            <Text tone="secondary" style={{ marginTop: spacing.xs }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.base,
    gap: spacing.sm,
  },
  back: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingRight: spacing.sm,
  },
  body: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  trailing: {
    flexShrink: 0,
    paddingTop: spacing.xs,
  },
});
