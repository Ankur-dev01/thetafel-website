import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, EmptyState } from '@/components/composite';
import { Text } from '@/components/primitives';
import { semantic, spacing } from '@/design-system';

import { ScreenHeader } from './ScreenHeader';

type Props = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  phase: string;
  description: string;
  headerTrailing?: React.ReactNode;
  children?: React.ReactNode;
};

// Standard placeholder body used by every not-yet-implemented tab landing.
// Renders an EmptyState card explaining which phase brings the real feature.
export function PlaceholderScreen({
  eyebrow,
  title,
  subtitle,
  phase,
  description,
  headerTrailing,
  children,
}: Props) {
  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          eyebrow={eyebrow}
          title={title}
          subtitle={subtitle}
          trailing={headerTrailing}
        />
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Card padding="lg">
          <EmptyState title={phase} description={description} />
        </Card>
        {children ? <View style={{ marginTop: spacing.lg }}>{children}</View> : null}
        <View style={styles.foot}>
          <Text variant="caption" tone="muted">
            Phase 4 · navigation shell · placeholder
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  foot: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
});
