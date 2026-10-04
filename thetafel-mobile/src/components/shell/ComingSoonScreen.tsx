import { ScrollView, StyleSheet } from 'react-native';

import { Card, EmptyState } from '@/components/composite';
import { semantic, spacing } from '@/design-system';

type Props = {
  title: string;
  description: string;
};

// Phase 11 deferral: the web dashboard has no Guests/Analytics API yet
// (both pages are placeholders), so mobile mirrors that state.
export function ComingSoonScreen({ title, description }: Props) {
  return (
    <ScrollView contentContainerStyle={styles.body} style={styles.root}>
      <Card padding="lg">
        <EmptyState title={title} description={description} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: semantic.bg.default },
  body: { padding: spacing.lg, paddingBottom: spacing.xxxl },
});
