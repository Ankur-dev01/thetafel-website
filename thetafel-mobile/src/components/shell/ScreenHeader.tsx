import { router } from 'expo-router';
import { StyleSheet, View, type ViewProps } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/brand';
import { IconButton, Text } from '@/components/primitives';
import { fontFamily, radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useIsOffline } from '@/hooks/useNetworkStatus';
import { useT } from '@/i18n';
import { useMeStore } from '@/state/meStore';

type Props = ViewProps & {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  // When true, renders a round back button in the shell that pops the nav
  // stack (inner screens that hide the Stack header, e.g. Analytics).
  showBack?: boolean;
  onBack?: () => void;
};

// Top of every tab landing screen (redesign, Dec 2026). Two layers, like the
// web dashboard on a phone:
//   1. the ink shell: Tafel mark, the restaurant's name in condensed caps and
//      a Live / Paused status chip (it owns the status-bar inset);
//   2. the top of the cream sheet that slides over it, with the page title in
//      big condensed caps, an optional subtitle and trailing actions.
// The screen's own content continues the sheet underneath (same colour).
export function ScreenHeader({ eyebrow, title, subtitle, trailing, showBack, onBack, style, ...rest }: Props) {
  const { semantic } = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const me = useMeStore((s) => s.data);
  const name = me?.restaurant.name ?? 'Tafel';
  const paused = !!me?.restaurant.paused;
  // Without a connection the app can't confirm anything is live, so the chip
  // says so instead of staying green.
  const offline = useIsOffline();
  const showEyebrow = eyebrow && eyebrow !== t('shell.eyebrow');

  return (
    <View style={[{ backgroundColor: semantic.shell.bg, paddingTop: insets.top }, style]} {...rest}>
      <View style={styles.shellRow}>
        {showBack ? (
          <IconButton
            icon="chevL"
            variant="shell"
            size={44}
            accessibilityLabel={t('common.back')}
            onPress={() => {
              if (onBack) return onBack();
              if (router.canGoBack()) router.back();
            }}
          />
        ) : (
          <Logo variant="mark" tone="cream" size={22} style={{ paddingHorizontal: 0, paddingVertical: 0 }} />
        )}
        <Text numberOfLines={1} style={[styles.venue, { color: semantic.shell.fg }]}>
          {name}
        </Text>
        <View style={[styles.status, { backgroundColor: semantic.shell.raised }]}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor: offline
                  ? semantic.status.danger
                  : paused
                    ? semantic.tone.attention.bg
                    : '#7fd06b',
              },
            ]}
          />
          <Text style={[styles.statusText, { color: semantic.shell.fg }]}>
            {offline
              ? t('shell.offlineChip')
              : me?.kitchen_mode
                ? t('shell.kitchen')
                : paused
                  ? t('shell.paused')
                  : t('shell.live')}
          </Text>
        </View>
      </View>

      <View style={[styles.sheetTop, { backgroundColor: semantic.bg.default }]}>
        <View style={styles.titleRow}>
          <Animated.View entering={FadeIn.duration(260)} style={{ flex: 1 }}>
            {showEyebrow ? (
              <Text variant="overline" tone="accent" style={{ marginBottom: spacing.xs }}>
                {eyebrow}
              </Text>
            ) : null}
            <Text variant="displayL" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
              {title}
            </Text>
            {subtitle ? (
              <Text tone="muted" variant="caption" style={{ marginTop: 6 }} numberOfLines={2}>
                {subtitle}
              </Text>
            ) : null}
          </Animated.View>
          {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shellRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    minHeight: 60,
  },
  venue: {
    flex: 1,
    fontFamily: fontFamily.display,
    fontSize: 22,
    lineHeight: 24,
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontFamily: fontFamily.monoMedium, fontSize: 12, lineHeight: 15 },
  sheetTop: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  trailing: { flexShrink: 0, paddingBottom: 4 },
});
