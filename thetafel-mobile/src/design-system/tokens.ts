// Tafel Mobile — design tokens.
// Canonical color values mirror `tailwind.config.ts` in thetafel-website-main.
// See PRD §31–§37.

import type { ViewStyle } from 'react-native';

// ─── Brand palette ─────────────────────────────────────────────────────────
// Aligned to the official Tafel Brandbook.
//   Primary (burnt orange): #E84F03 · #FF6E0D · #FF8D34 · #FFB76F · #FFD5A7
//   Secondary (ochre):      #D48109 · #F2AA0E · #F8C927 · #F9DB50 · #FBEB8C
//   Neutrals: #FFF6EC · #FFECD3 · #FFFCEB · #FDF5C8 · #FAFAFA · #E6E6E6
//             #A5A5A5 · #767676 · #434343 · #292929 · #101010
// Existing keys (cream/warm/amber/earth/…) are preserved as aliases pointing to
// the closest Brandbook value so downstream imports keep working.
export const palette = {
  // Legacy alias keys — remapped to Brandbook neutrals + primary/secondary.
  cream: '#fff6ec',        // Brandbook warm cream (lightest neutral).
  warm: '#ffecd3',         // Brandbook warm neutral (subtle warm surface).
  warm2: '#fdf5c8',        // Brandbook light ochre neutral (soft page tint).
  amber: '#ff6e0d',        // Tafel orange (redesign accent, Brandbook primary 400).
  amberDark: '#e84f03',    // Pressed orange (Brandbook primary base).
  amberLight: '#ffe7cc',   // Soft orange tint.
  earth: '#101010',        // Brandbook near-black (primary text / dark bg).
  earthMid: '#434343',     // Brandbook dark grey (secondary text).
  stone: '#767676',        // Brandbook mid grey (muted text / icons).
  stoneLight: '#a5a5a5',   // Brandbook light grey (disabled / strong border).
  night: '#101010',        // Brandbook near-black (dark surfaces).
  green: '#25d366',        // WhatsApp brand green — semantic use only.
  // Derived status hues (warm-system compatible).
  success: '#2e5a1e',      // Sage ink — semantic success.
  sage: '#d5e6c1',         // Sage — "done" blocks and chips.
  danger: '#b3261e',       // Semantic danger.
  white: '#ffffff',
  black: '#000000',

  // ── Brandbook — Primary scale (warm burnt-orange) ──
  brandPrimary: '#e84f03',
  brandPrimary400: '#ff6e0d',
  brandPrimary300: '#ff8d34',
  brandPrimary200: '#ffb76f',
  brandPrimary100: '#ffd5a7',

  // ── Brandbook — Secondary scale (ochre / yellow-orange) ──
  brandSecondary: '#d48109',
  brandSecondary400: '#f2aa0e',
  brandSecondary300: '#f8c927',
  brandSecondary200: '#f9db50',
  brandSecondary100: '#fbeb8c',

  // ── Brandbook — Neutrals (backgrounds, text, borders, disabled) ──
  neutralCream: '#fff6ec',
  neutralWarm: '#ffecd3',
  neutralYellowSoft: '#fffceb',
  neutralYellowTint: '#fdf5c8',
  neutralGrey50: '#fafafa',
  neutralGrey100: '#e6e6e6',
  neutralGrey300: '#a5a5a5',
  neutralGrey500: '#767676',
  neutralGrey700: '#434343',
  neutralGrey800: '#292929',
  neutralGrey900: '#101010',
} as const;

// Back-compat named export (Phase 1 code paths import `colors`).
export const colors = {
  cream: palette.cream,
  warm: palette.warm,
  warm2: palette.warm2,
  amber: palette.amber,
  amberDark: palette.amberDark,
  amberLight: palette.amberLight,
  earth: palette.earth,
  earthMid: palette.earthMid,
  stone: palette.stone,
  stoneLight: palette.stoneLight,
  night: palette.night,
  green: palette.green,
} as const;

// ─── Semantic tokens (redesign, Dec 2026) ──────────────────────────────────
// Matches the web dashboard redesign Ankur approved on Dec 6 2026: an ink
// shell, cream sheets, Tafel orange as the one accent, ochre yellow for
// "needs attention" and sage for "done". Two parallel sets, one per scheme;
// `useTheme()` returns the active one. Both sets have the same shape.
//
//   shell  — the ink frame at the top of every screen (logo, restaurant name)
//   bg     — the sheet that slides over the shell, and the cards on it
//   tone   — one colour pair per meaning, for chips, pills and colour blocks
//   ink    — the strongest-contrast surface (ink on cream, cream on dark):
//            primary buttons, active filter pills, selected states.

export const semanticLight = {
  shell: {
    bg: palette.neutralGrey900,          // #101010 ink frame
    raised: '#222120',                   // chips/buttons on the shell
    fg: palette.neutralCream,            // #fff6ec
    muted: 'rgba(255,246,236,0.66)',
    hairline: 'rgba(255,246,236,0.10)',
  },
  bg: {
    default: palette.neutralCream,       // #fff6ec — the sheet
    elevated: palette.white,             // cards and rows on the sheet
    muted: '#f6e9d8',                    // inset wells, pressed rows
    subtle: '#fbf0e2',                   // softest tint, skeletons
    dark: palette.neutralGrey900,        // #101010
    darkElevated: '#1c1c1c',
  },
  text: {
    primary: palette.neutralGrey900,     // #101010
    secondary: '#3f3830',
    muted: '#6b6158',                    // 5.6:1 on cream
    disabled: '#a89f95',
    inverse: palette.neutralCream,
    accent: '#b23c03',                   // orange text on cream (AA)
  },
  border: {
    default: '#eee2d0',                  // hairline on cream
    strong: '#d9c8b1',
    warm: '#eee2d0',
    dark: 'rgba(255,246,236,0.10)',
  },
  accent: {
    primary: palette.brandPrimary400,    // #ff6e0d — Tafel orange
    primaryPressed: palette.brandPrimary,// #e84f03
    primaryTint: '#ffe7cc',
    secondary: palette.brandSecondary200,// #f9db50 — ochre
    secondaryTint: '#fcf0b8',
    onAccent: palette.neutralGrey900,    // ink text on orange / ochre
  },
  ink: {
    bg: palette.neutralGrey900,
    pressed: '#2b2a29',
    fg: palette.neutralCream,
  },
  tone: {
    attention: { bg: '#f9db50', fg: '#101010' },
    progress: { bg: '#ff6e0d', fg: '#101010' },
    done: { bg: '#d5e6c1', fg: '#2e5a1e' },
    danger: { bg: '#f9deda', fg: '#b3261e' },
    soft: { bg: '#ffe7cc', fg: '#b23c03' },
    neutral: { bg: '#f1e4d2', fg: '#3f3830' },
    peach: { bg: '#ffd5a7', fg: '#101010' },
  },
  status: {
    success: '#2e5a1e',
    warning: '#8f5c00',
    danger: '#b3261e',
    info: '#3f3830',
  },
  overlay: 'rgba(16,16,16,0.55)',
} as const;

export const semanticDark = {
  shell: {
    bg: '#0a0a0a',
    raised: '#1f1d1b',
    fg: palette.neutralCream,
    muted: 'rgba(255,246,236,0.62)',
    hairline: 'rgba(255,246,236,0.08)',
  },
  bg: {
    default: '#171513',                  // warm charcoal sheet
    elevated: '#221f1c',                 // cards
    muted: '#2c2824',                    // inset wells, pressed rows
    subtle: '#1d1a17',
    dark: '#0a0a0a',
    darkElevated: '#221f1c',
  },
  text: {
    primary: palette.neutralCream,       // #fff6ec — 16:1 on the sheet
    secondary: '#d8cec2',                // 11:1
    muted: '#a69c91',                    // 6.4:1
    disabled: '#6e655c',
    inverse: palette.neutralGrey900,
    accent: '#ff9a4d',                   // orange text on dark (AA)
  },
  border: {
    default: 'rgba(255,246,236,0.08)',
    strong: 'rgba(255,246,236,0.18)',
    warm: 'rgba(255,246,236,0.08)',
    dark: 'rgba(255,246,236,0.08)',
  },
  accent: {
    primary: palette.brandPrimary400,    // #ff6e0d
    primaryPressed: palette.brandPrimary300, // #ff8d34
    primaryTint: 'rgba(255,110,13,0.16)',
    secondary: palette.brandSecondary200,
    secondaryTint: 'rgba(249,219,80,0.14)',
    onAccent: palette.neutralGrey900,
  },
  ink: {
    // Inverted: on a dark sheet the strongest surface is cream.
    bg: palette.neutralCream,
    pressed: '#e9dccb',
    fg: palette.neutralGrey900,
  },
  tone: {
    attention: { bg: '#f9db50', fg: '#101010' },
    progress: { bg: '#ff6e0d', fg: '#101010' },
    done: { bg: '#26341e', fg: '#c2e0a6' },
    danger: { bg: '#3d1d19', fg: '#ff9d8f' },
    soft: { bg: 'rgba(255,110,13,0.16)', fg: '#ffb27a' },
    neutral: { bg: '#2c2824', fg: '#d8cec2' },
    peach: { bg: '#ffd5a7', fg: '#101010' },
  },
  status: {
    success: '#a9d18b',
    warning: '#f9db50',
    danger: '#ff8a7a',
    info: '#d8cec2',
  },
  overlay: 'rgba(0,0,0,0.66)',
} as const;

type Widen<T> = { [K in keyof T]: T[K] extends object ? Widen<T[K]> : string };
export type Semantic = Widen<typeof semanticLight>;
export type ToneName = keyof Semantic['tone'];

// Static fallback for the few non-React call sites. Screens read the live
// scheme from `useTheme()`.
export const semantic = semanticDark;

// ─── Spacing (4pt grid, PRD §35.1) ─────────────────────────────────────────
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  xxxxl: 48,
  huge: 64,
} as const;

// ─── Radius (redesign: big soft blocks, pill controls) ─────────────────────
export const radius = {
  none: 0,
  sm: 10,
  input: 18,
  button: 100,
  row: 22,
  card: 26,
  block: 30,
  sheet: 34,
  pill: 100,
} as const;

// ─── Shadows / elevation (PRD §35.3) ───────────────────────────────────────
type Shadow = Pick<
  ViewStyle,
  'shadowColor' | 'shadowOffset' | 'shadowOpacity' | 'shadowRadius' | 'elevation'
>;

export const shadow: Record<
  'none' | 'card' | 'cardPressed' | 'sheet' | 'amberGlow',
  Shadow
> = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  card: {
    shadowColor: palette.earth,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  cardPressed: {
    shadowColor: palette.earth,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 4,
  },
  sheet: {
    shadowColor: palette.earth,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 8,
  },
  amberGlow: {
    shadowColor: palette.amber,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 3,
  },
};

// ─── Typography (redesign) ─────────────────────────────────────────────────
// Display: Archivo Condensed ExtraBold, uppercase (page titles, card titles,
// big numbers). Body: Jost. Numbers: IBM Plex Mono (times, prices, counts,
// order codes). Family keys match the fonts registered in `fonts.ts`.
export const fontFamily = {
  bodyLight: 'Jost_300Light',
  body: 'Jost_400Regular',
  bodyMedium: 'Jost_500Medium',
  bodySemibold: 'Jost_600SemiBold',
  bodyBold: 'Jost_700Bold',
  display: 'ArchivoCondensed-ExtraBold',
  displayMedium: 'ArchivoCondensed-ExtraBold',
  displayBold: 'ArchivoCondensed-ExtraBold',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
  monoSemibold: 'IBMPlexMono_600SemiBold',
  // Legacy wordmark face (Logo text fallback only).
  raleway: 'Raleway_700Bold',
} as const;

type TypographyStyle = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  textTransform?: 'uppercase';
};

const display = (fontSize: number, lineHeight: number): TypographyStyle => ({
  fontFamily: fontFamily.display,
  fontSize,
  lineHeight,
  letterSpacing: 0.1,
  textTransform: 'uppercase',
});

export const typography = {
  displayXL: display(52, 50),
  displayL: display(40, 40),
  h1: display(32, 32),
  h2: display(23, 24),
  h3: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 16,
    lineHeight: 21,
  },
  body: {
    fontFamily: fontFamily.body,
    fontSize: 15,
    lineHeight: 22,
  },
  bodyStrong: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
  },
  caption: {
    fontFamily: fontFamily.body,
    fontSize: 13,
    lineHeight: 18,
  },
  overline: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
  },
  button: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  num: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  numS: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: -0.1,
  },
  numL: {
    fontFamily: fontFamily.monoSemibold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
} satisfies Record<string, TypographyStyle>;

export type TypographyVariant = keyof typeof typography;

// ─── Motion ────────────────────────────────────────────────────────────────
// Durations for timing animations, plus two springs: `press` for the tactile
// scale-down on any tappable surface, `settle` for sheets and pills sliding.
export const motion = {
  fast: 120,
  base: 200,
  slow: 280,
  enter: 360,
  pressScale: 0.97,
  spring: {
    press: { damping: 18, stiffness: 420, mass: 0.6 },
    settle: { damping: 22, stiffness: 240, mass: 0.9 },
  },
} as const;

// ─── Gradients (PRD §32) ───────────────────────────────────────────────────
export const gradients = {
  heroCinematic: {
    colors: [palette.night, palette.earth, palette.amberDark] as const,
    locations: [0, 0.45, 1] as const,
    // 140deg → start ~ top-left, end ~ bottom-right (RN uses start/end 0..1).
    start: { x: 0, y: 0 } as const,
    end: { x: 1, y: 1 } as const,
  },
  amberWarm: {
    colors: [palette.amber, palette.amberDark] as const,
    locations: [0, 1] as const,
    start: { x: 0, y: 0 } as const,
    end: { x: 0, y: 1 } as const,
  },
  sunset: {
    colors: [palette.danger, palette.amber, palette.amberLight] as const,
    locations: [0, 0.6, 1] as const,
    start: { x: 0, y: 0 } as const,
    end: { x: 1, y: 1 } as const,
  },
} as const;

export type GradientToken = keyof typeof gradients;

// ─── Sizing helpers (PRD §30 accessibility) ────────────────────────────────
export const minTapTarget = 44; // iOS HIG; Android 48dp handled per component.
