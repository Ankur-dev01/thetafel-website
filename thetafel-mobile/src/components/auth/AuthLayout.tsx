// Signed-out screens (redesign): the same ink shell + cream sheet as the
// signed-in app. Shell holds the logo (or a back button), an orange mono
// eyebrow, the condensed caps title and a short intro; the sheet slides up
// underneath with the form. Works in both themes because the shell is
// always ink and the sheet follows the semantic tokens.

import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/brand';
import { IconButton, Text } from '@/components/primitives';
import { fontFamily, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { BLOCK_MAX_WIDTH } from '@/hooks/useWideLayout';

import { LoginBackdrop } from './LoginBackdrop';

type Props = {
  eyebrow: string;
  title: string;
  intro?: string;
  onBack?: () => void;
  backLabel?: string;
  children: React.ReactNode;
};

export function AuthLayout({ eyebrow, title, intro, onBack, backLabel, children }: Props) {
  const { semantic } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: semantic.shell.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LoginBackdrop />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        bounces={false}>
        <Animated.View
          entering={FadeIn.duration(320)}
          style={[styles.shell, { paddingTop: insets.top + spacing.lg }]}>
          <View style={styles.topRow}>
            {onBack ? (
              <IconButton
                icon="chevL"
                variant="shell"
                size={44}
                accessibilityLabel={backLabel ?? ''}
                onPress={onBack}
              />
            ) : (
              <Logo tone="cream" size={34} />
            )}
          </View>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text variant="displayL" style={styles.title}>
            {title}
          </Text>
          {intro ? <Text style={styles.intro}>{intro}</Text> : null}
        </Animated.View>
        <Animated.View
          entering={FadeInDown.duration(380).delay(80)}
          style={[
            styles.sheet,
            { backgroundColor: semantic.bg.default, paddingBottom: insets.bottom + spacing.xl },
          ]}>
          {children}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, width: '100%', maxWidth: BLOCK_MAX_WIDTH, alignSelf: 'center' },
  shell: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44, marginBottom: spacing.xxl },
  eyebrow: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: '#ff8d34',
  },
  title: { color: '#fff6ec', marginTop: spacing.sm },
  intro: { color: 'rgba(255,246,236,0.72)', marginTop: spacing.md },
  sheet: {
    flexGrow: 1,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
});
