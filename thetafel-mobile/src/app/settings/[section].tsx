import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card, EmptyState } from '@/components/composite';
import { Text } from '@/components/primitives';
import { BookingSettingsScreen } from '@/components/settings/BookingSettingsScreen';
import { FloorSettingsScreen } from '@/components/settings/FloorSettingsScreen';
import { HoursSettingsScreen } from '@/components/settings/HoursSettingsScreen';
import { OrderingSettingsScreen } from '@/components/settings/OrderingSettingsScreen';
import { PaymentsSettingsScreen } from '@/components/settings/PaymentsSettingsScreen';
import { QrSettingsScreen } from '@/components/settings/QrSettingsScreen';
import { semantic, spacing } from '@/design-system';

// Phase 12 · Live settings sections. Payments, Booking, Floor, Opening
// hours, Ordering and QR all have real GET+POST endpoints (backend
// commit ea8e97d). Every screen loads current values from the dashboard
// API and saves through the existing POST mutation. Success is only
// reported after a real HTTP 200; failure surfaces the backend's actual
// error code/message and preserves the operator's unsaved edits.

const TITLES: Record<string, string> = {
  booking: 'Booking rules',
  floor: 'Floor plan',
  hours: 'Opening hours',
  ordering: 'Ordering',
  qr: 'QR ordering',
  payments: 'Payments',
};

export default function SettingsSection() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const navigation = useNavigation();
  const title = section ? (TITLES[section] ?? 'Settings') : 'Settings';

  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  switch (section) {
    case 'payments':
      return <PaymentsSettingsScreen />;
    case 'booking':
      return <BookingSettingsScreen />;
    case 'floor':
      return <FloorSettingsScreen />;
    case 'hours':
      return <HoursSettingsScreen />;
    case 'ordering':
      return <OrderingSettingsScreen />;
    case 'qr':
      return <QrSettingsScreen />;
  }

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <Card padding="lg">
        <View>
          <Text variant="h2">Unknown section</Text>
          <Text tone="secondary" style={{ marginTop: spacing.sm }}>
            No settings section named &quot;{section}&quot;.
          </Text>
          <EmptyState
            title="Not found"
            description="Try another entry from the settings list."
          />
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: spacing.lg,
    backgroundColor: semantic.bg.default,
    flexGrow: 1,
  },
});
