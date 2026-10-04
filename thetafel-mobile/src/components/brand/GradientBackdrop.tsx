import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, type ViewProps } from 'react-native';

import { gradients, type GradientToken } from '@/design-system';

type Props = ViewProps & {
  variant?: GradientToken;
};

// Cinematic gradient wash — use only where PRD §32 allows:
// splash, Today hero card, empty-state illustrations, marketing modals.
export function GradientBackdrop({
  variant = 'heroCinematic',
  style,
  children,
  ...rest
}: Props) {
  const g = gradients[variant];
  return (
    <LinearGradient
      colors={g.colors as unknown as readonly [string, string, ...string[]]}
      locations={g.locations as unknown as readonly [number, number, ...number[]]}
      start={g.start}
      end={g.end}
      style={[StyleSheet.absoluteFill, style]}
      {...rest}>
      {children}
    </LinearGradient>
  );
}
