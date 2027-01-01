// Animated pieces of the sign-in screen (redesign, Dec 2026): a warm orange
// glow, the official Tafel mark as a slow-floating watermark, a live service
// clock and a mono ticker of what the app runs. Pure decoration: nothing here
// is interactive, and everything holds still when Reduce Motion is on.

import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Logo } from '@/components/brand';
import { Text } from '@/components/primitives';
import { fontFamily } from '@/design-system';
import { formatDate, formatTime, useLocale } from '@/i18n';

/** Orange glow + floating Tafel mark, absolutely filling the screen. */
export function LoginBackdrop() {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const gx = width * 0.9;
  const gy = height * 0.16;
  const gr = Math.max(width, height) * 0.62;
  const float = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    float.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 5200, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      ),
    );
  }, [reduced, float]);
  const markStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -14 * float.get() },
      { rotate: `${-12 + 4 * float.get()}deg` },
    ],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="glow" cx={gx} cy={gy} r={gr} fx={gx} fy={gy} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#ff6e0d" stopOpacity="0.42" />
            <Stop offset="0.45" stopColor="#e84f03" stopOpacity="0.12" />
            <Stop offset="1" stopColor="#101010" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={gx} cy={gy} r={gr} fill="url(#glow)" />
      </Svg>
      <Animated.View style={[styles.mark, markStyle]}>
        <Logo variant="mark" tone="amber" size={250} style={{ opacity: 0.16 }} />
      </Animated.View>
    </View>
  );
}

/** "DI 8 DEC · 23:41" with a breathing orange dot. */
export function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  const locale = useLocale();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (reduced) return;
    pulse.set(withRepeat(withTiming(0.25, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [reduced, pulse]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  return (
    <View style={styles.clock}>
      <Animated.View style={[styles.dot, dotStyle]} />
      <Text style={styles.clockText}>
        {formatDate(now, locale).replace('.', '')} · {formatTime(now, locale)}
      </Text>
    </View>
  );
}

/** Endless mono ticker. */
export function Ticker({ text }: { text: string }) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    if (!w || reduced) return;
    x.set(0);
    x.set(withRepeat(withTiming(-w, { duration: w * 32, easing: Easing.linear }), -1, false));
  }, [w, reduced, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const chunk = `${text.toUpperCase().split(' · ').join('\u00a0\u00a0·\u00a0\u00a0')}\u00a0\u00a0·\u00a0\u00a0`;
  return (
    <View style={styles.tickerWrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.tickerRow, style]}>
        <Text
          numberOfLines={1}
          style={styles.tickerText}
          onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {chunk}
        </Text>
        <Text numberOfLines={1} style={styles.tickerText}>
          {chunk}
        </Text>
        <Text numberOfLines={1} style={styles.tickerText}>
          {chunk}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { position: 'absolute', right: -70, top: 70 },
  clock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,246,236,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,246,236,0.10)',
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#ff6e0d' },
  clockText: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    letterSpacing: 0.4,
    color: 'rgba(255,246,236,0.85)',
    textTransform: 'uppercase',
  },
  tickerWrap: { overflow: 'hidden', height: 22 },
  // Wider than any screen on purpose: a row as wide as the screen makes each
  // text shrink to fit and end in "…", so the last words never came by.
  tickerRow: { flexDirection: 'row', alignSelf: 'flex-start', width: 6000 },
  tickerText: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    lineHeight: 22,
    letterSpacing: 1.6,
    color: 'rgba(255,246,236,0.38)',
    flexShrink: 0,
  },
});
