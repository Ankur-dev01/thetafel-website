import { StyleSheet, View, type ViewProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { palette } from '@/design-system';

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

const LOGO_VIEWBOX = '28215 30964.9 144.5 26.2';
const LOGO_PATHS = [
  'M28242.2 30969.1H28217.3C28216 30969.1 28215 30968.1 28215 30966.9V30964.9H28244.6L28244.6 30966.9C28244.6 30968.1 28243.5 30969.1 28242.2 30969.1V30969.1Z',
  'M28233.4 30976.3C28233.3 30978 28235.1 30979.7 28236.3 30980.7C28237.4 30981.5 28238.6 30982.3 28239.8 30983C28240.2 30983.1 28240.2 30983.6 28240 30983.8C28238.9 30985.2 28236.7 30987 28235.3 30988.1L28231.5 30991C28231.3 30991.1 28231 30991.1 28230.8 30991C28230.7 30990.9 28230.6 30990.7 28230.6 30990.5V30974.7C28230.6 30974.2 28230.7 30973.8 28230.9 30973.3C28231.5 30972.1 28232.8 30971.5 28234.2 30971.5L28244 30971.5C28244.2 30971.5 28244.4 30971.6 28244.4 30971.7C28244.5 30971.8 28244.6 30972.1 28244.4 30972.2L28240.7 30976.7C28240.5 30976.8 28240.4 30977 28240.3 30977C28240.1 30977 28239.9 30977 28239.7 30976.9C28238.7 30975.8 28237.4 30974.8 28235.8 30974.7C28235.3 30974.6 28234.9 30974.6 28234.5 30974.8C28233.8 30975.1 28233.4 30975.7 28233.4 30976.3V30976.3Z',
  'M28219.9 30983C28221.7 30981.9 28223.2 30981 28224.7 30979.5C28225.5 30978.7 28226.4 30977.5 28226.3 30976.3C28226.3 30975.5 28225.7 30974.8 28224.7 30974.7C28223.5 30974.5 28222.3 30975 28221.4 30975.7C28220.8 30976 28220.4 30976.4 28219.9 30976.8C28219.7 30977 28219.4 30977 28219.2 30976.8L28218.2 30975.6L28215.3 30972.3C28215.1 30972.1 28215 30972 28215.1 30971.8C28215.2 30971.6 28215.4 30971.5 28215.6 30971.5L28225.5 30971.5C28227 30971.5 28228.4 30972.1 28228.9 30973.5C28229 30973.9 28229.1 30974.3 28229.1 30974.7V30990.5C28229.1 30990.8 28229 30990.9 28228.8 30991C28228.6 30991.1 28228.4 30991.1 28228.2 30991L28224.4 30988C28222.9 30986.9 28220.9 30985.2 28219.7 30983.9C28219.5 30983.6 28219.6 30983.1 28219.9 30983H28219.9Z',
  'M28272.6 30969H28264.1V30991H28260V30969H28251.5V30965.4H28272.6V30969ZM28281 30965.4H28284.9L28294.8 30991H28290.6L28287.9 30984H28278L28275.3 30991H28271L28281 30965.4ZM28287.1 30981.1L28283 30969.8L28278.7 30981.1H28287.1ZM28298 30991V30965.4H28315V30969H28302V30976.6H28312.9V30980H28302V30991H28298ZM28336.4 30987.4V30991H28318.8V30965.4H28336.1V30969H28322.9V30976.3H28334.3V30979.6H28322.9V30987.4H28336.4ZM28340.6 30991V30965.4H28344.6V30987.4H28358.3V30991H28340.6Z',
];
const LOGO_ASPECT = 144.5 / 26.2;

// Official Tafel lockup (mark + TAFEL wordmark), verbatim from
// thetafel-website/components/home/svgs.tsx → `TafelLogo` (first four paths;
// the rest of that artboard sits outside its viewBox). Do not modify.
// `wordmark` = the official lockup vector (redesign: was a Raleway text render).
// `mark` = official TafelBrandMark vector, min 20pt per PRD §34.
export function Logo({
  tone = 'earth',
  variant = 'wordmark',
  size,
  style,
  ...rest
}: Props) {
  const height = size ?? (variant === 'wordmark' ? 22 : 24);
  const safeHeight = Math.max(height, variant === 'wordmark' ? 14 : 16);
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

  const w = Math.round(safeHeight * LOGO_ASPECT);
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
      <Svg width={w} height={safeHeight} viewBox={LOGO_VIEWBOX}>
        {LOGO_PATHS.map((d, i) => (
          <Path key={i} d={d} fill={color} />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'flex-start',
  },
});
