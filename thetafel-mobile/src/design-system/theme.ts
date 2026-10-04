// Tafel Mobile theme surface — light-only for v1 (PRD §35.2, §26).
// Bundles semantic tokens for consumption by primitives/composites.

import {
  gradients,
  motion,
  palette,
  radius,
  semantic,
  shadow,
  spacing,
  typography,
} from './tokens';

export const theme = {
  palette,
  color: semantic,
  spacing,
  radius,
  shadow,
  typography,
  motion,
  gradients,
} as const;

export type Theme = typeof theme;
