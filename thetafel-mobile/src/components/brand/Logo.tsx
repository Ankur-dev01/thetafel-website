import { StyleSheet, Text, View, type ViewProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { fontFamily, palette } from '@/design-system';

type Tone = 'earth' | 'cream' | 'amber';
type Variant = 'wordmark' | 'mark';

type Props = ViewProps & {
  tone?: Tone;
  variant?: Variant;
  size?: number; // wordmark height in pt
};

const toneColor: Record<Tone, string> = {
  earth: palette.earth,
  cream: palette.cream,
  amber: palette.amber,
};

// Official TafelBrandMark path data (verbatim, extracted from Figma via
// thetafel-website-main/components/home/svgs.tsx → `TafelBrandMark`).
// Do not modify: the geometry is the source of truth for the Tafel mark.
const MARK_VIEWBOX = '28440.60 34699.00 648.20 583.10';
const MARK_PATHS = [
  'M29036.7 34792.2H28491.8C28463.3 34792.2 28441.1 34769.3 28440.6 34743.2V34699H29088.7L29088.8 34743.2C29088.3 34769.7 29065.7 34792.3 29036.7 34792.3V34792.2Z',
  'M28842.7 34952.9C28841.4 34990 28880.3 35026.8 28908.1 35049.3C28932.1 35068.8 28957.7 35085 28985 35100.2C28991.8 35104 28993 35114.3 28988.4 35120.1C28964.8 35149.6 28915.6 35189.9 28884.7 35214.1L28801.1 35279.4C28797.6 35282.1 28791.1 35281 28787.8 35279.1C28784.1 35277.1 28781.9 35273.1 28781.9 35267.9V34917.4C28781.9 34906.1 28785 34896 28789.6 34886.2C28802.2 34859 28831.2 34845.2 28862 34845.2L29075.7 34845.1C29080.3 34845.1 29083.9 34846.8 29085.8 34849.9C29087.5 34852.7 29088.5 34857.6 29085.8 34860.8L29002.9 34961.1C29000.2 34964.4 28997.5 34967.1 28994.4 34967.7C28989.8 34968.5 28985.5 34967.9 28982.5 34964.9C28959.2 34940.7 28931.4 34919.4 28895.9 34915.7C28885.8 34914.7 28875.9 34915.3 28866.8 34919.2C28852.4 34925.3 28843.2 34937.8 28842.7 34953V34952.9Z',
  'M28547 35100.5C28586.4 35077.8 28621.2 35056.3 28652.6 35023.7C28670.8 35004.9 28689.4 34979.4 28688.9 34953C28688.5 34933.5 28674.2 34918.3 28654 34915.8C28627.5 34912.5 28601 34923.9 28580 34938.4C28568.5 34946.3 28558.8 34955.1 28548.5 34964.3C28544.5 34967.9 28536.3 34968 28532.6 34963.7L28509.6 34936.6L28446.4 34863.5C28443.2 34859.7 28441.1 34856.2 28443.3 34851C28444.8 34847.7 28448.8 34845.1 28454.1 34845.1L28670.6 34845.2C28703.2 34845.2 28733.8 34859.7 28744.7 34889.7C28747.8 34898.3 28749.7 34906.9 28749.7 34916.5V35268.8C28749.7 35273.9 28746.8 35277.7 28743.4 35279.3C28739.1 35281.4 28733.4 35281.4 28729.6 35278.4L28647 35213.2C28614.8 35187.8 28569 35151.2 28544 35120.3C28539.3 35114.6 28540.4 35104.3 28546.9 35100.5H28547Z',
];
// Mark aspect ratio 648.2 : 583.1 ≈ 1.11 : 1 (slightly wider than tall).
const MARK_ASPECT = 648.2 / 583.1;

// `wordmark` = text render (Raleway Bold), min 24pt per PRD §34.
// `mark` = official TafelBrandMark vector, min 20pt per PRD §34.
export function Logo({
  tone = 'earth',
  variant = 'wordmark',
  size,
  style,
  ...rest
}: Props) {
  const height = size ?? (variant === 'wordmark' ? 32 : 24);
  const safeHeight = Math.max(height, variant === 'wordmark' ? 24 : 20);
  const clearSpace = Math.round(safeHeight * 0.35); // ≈ x-height clear space
  const color = toneColor[tone];

  if (variant === 'mark') {
    // Render the official TafelBrandMark vector unchanged.
    // Width = height × aspect keeps original proportions (no stretch).
    const w = Math.round(safeHeight * MARK_ASPECT);
    return (
      <View
        accessibilityRole="image"
        accessibilityLabel="Tafel"
        style={[
          styles.wrap,
          { paddingHorizontal: clearSpace, paddingVertical: clearSpace / 2 },
          style,
        ]}
        {...rest}>
        <Svg width={w} height={safeHeight} viewBox={MARK_VIEWBOX}>
          {MARK_PATHS.map((d, i) => (
            <Path key={i} d={d} fill={color} />
          ))}
        </Svg>
      </View>
    );
  }

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Tafel"
      style={[
        styles.wrap,
        { paddingHorizontal: clearSpace, paddingVertical: clearSpace / 2 },
        style,
      ]}
      {...rest}>
      <Text
        style={[
          styles.text,
          {
            color,
            fontSize: safeHeight,
            lineHeight: safeHeight * 1.05,
          },
        ]}>
        Tafel
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'flex-start',
  },
  text: {
    fontFamily: fontFamily.displayBold,
    letterSpacing: -0.5,
    includeFontPadding: false,
  },
});
