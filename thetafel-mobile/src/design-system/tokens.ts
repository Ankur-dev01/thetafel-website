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
  amber: '#e84f03',        // Brandbook Primary base (burnt orange) — CTAs.
  amberDark: '#b83f02',    // Pressed state derived from primary (−~15% L).
  amberLight: '#ffd5a7',   // Brandbook Primary lightest tint (surface tint).
  earth: '#101010',        // Brandbook near-black (primary text / dark bg).
  earthMid: '#434343',     // Brandbook dark grey (secondary text).
  stone: '#767676',        // Brandbook mid grey (muted text / icons).
  stoneLight: '#a5a5a5',   // Brandbook light grey (disabled / strong border).
  night: '#101010',        // Brandbook near-black (dark surfaces).
  green: '#25d366',        // WhatsApp brand green — semantic use only.
  // Derived status hues (warm-system compatible).
  success: '#4a7c2a',      // Kept — warm forest green, semantic success.
  danger: '#b3391a',       // Kept — warm red-orange, semantic danger.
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

// ─── Semantic tokens ───────────────────────────────────────────────────────
// Names deliberately map onto Brandbook roles so screens don't hard-code hex.
// Two parallel sets, one per scheme. `useTheme()` returns the active one.
// The top-level `semantic` export stays as a backwards-compat alias pointing
// at the active scheme (dark by default — see A1 note below).

export const semanticLight = {
  bg: {
    default: palette.neutralCream,       // #fff6ec — page background
    elevated: palette.white,             // cards / elevated surfaces
    muted: palette.neutralWarm,          // #ffecd3 — subtle warm surface
    subtle: palette.neutralYellowTint,   // #fdf5c8 — softest warm tint
    dark: palette.neutralGrey900,        // #101010 — dark hero / night
    darkElevated: palette.neutralGrey800,// #292929 — dark card
  },
  text: {
    primary: palette.neutralGrey900,     // #101010 — primary text
    secondary: palette.neutralGrey700,   // #434343 — secondary text
    muted: palette.neutralGrey500,       // #767676 — muted / captions
    disabled: palette.neutralGrey300,    // #a5a5a5 — disabled text
    inverse: palette.neutralCream,       // text on dark surfaces
    accent: palette.brandPrimary,        // burnt-orange emphasis text
  },
  border: {
    default: palette.neutralGrey100,     // #e6e6e6 — hairline / dividers
    strong: palette.neutralGrey300,      // #a5a5a5 — strong border
    warm: palette.neutralWarm,           // warm-tinted border on cream
    dark: 'rgba(255,255,255,0.08)',      // border on dark surfaces
  },
  accent: {
    primary: palette.brandPrimary,       // #e84f03 — primary CTA
    primaryPressed: palette.amberDark,   // #b83f02 — pressed CTA
    primaryTint: palette.brandPrimary100,// #ffd5a7 — subtle primary bg
    secondary: palette.brandSecondary,   // #d48109 — ochre supporting accent
    secondaryTint: palette.brandSecondary100, // #fbeb8c — subtle ochre bg
  },
  status: {
    success: palette.success,            // #4a7c2a — semantic success
    warning: palette.brandSecondary,     // #d48109 — Brandbook ochre = warning
    danger: palette.danger,              // #b3391a — semantic danger
    info: palette.neutralGrey700,        // #434343 — neutral info
  },
} as const;

export const semanticDark = {
  bg: {
    default: '#0a0a0a',                  // Brandbook dark background
    elevated: '#1a1a1a',                 // dark card surface
    muted: '#141414',                    // subtle dark surface
    subtle: '#121212',                   // softest dark tint
    dark: palette.neutralGrey900,        // #101010 — unchanged accent dark
    darkElevated: palette.neutralGrey800,// #292929
  },
  text: {
    primary: palette.neutralGrey50,      // #fafafa — primary text on dark
    secondary: palette.neutralGrey300,   // #a5a5a5 — secondary text
    muted: palette.neutralGrey500,       // #767676 — muted / captions
    disabled: palette.neutralGrey700,    // #434343 — disabled text
    inverse: palette.neutralGrey900,     // text on light surfaces
    accent: palette.brandPrimary400,     // #ff6e0d — slightly brighter on dark
  },
  border: {
    default: 'rgba(255,255,255,0.08)',   // hairline / dividers on dark
    strong: 'rgba(255,255,255,0.16)',    // strong border on dark
    warm: 'rgba(255,214,167,0.08)',      // warm-tinted border on dark
    dark: 'rgba(255,255,255,0.08)',      // alias
  },
  accent: {
    primary: palette.brandPrimary,       // #e84f03 — primary CTA (unchanged)
    primaryPressed: palette.brandPrimary400, // #ff6e0d — pressed on dark
    primaryTint: 'rgba(232,79,3,0.12)',  // subtle primary tint on dark
    secondary: palette.brandSecondary400,// #f2aa0e — brighter ochre on dark
    secondaryTint: 'rgba(242,170,14,0.12)',
  },
  status: {
    success: '#5fa63b',                  // semantic success, lifted for dark
    warning: palette.brandSecondary400,  // #f2aa0e
    danger: '#e05a35',                   // semantic danger, lifted for dark
    info: palette.neutralGrey300,        // #a5a5a5 — neutral info on dark
  },
} as const;

type Widen<T> = { [K in keyof T]: T[K] extends object ? Widen<T[K]> : string };
export type Semantic = Widen<typeof semanticLight>;

// A1: `semantic` is the DEFAULT scheme (dark). Screens that still import
// `semantic` directly render in dark mode without further changes. Screens
// migrated to `useTheme()` switch live when the user flips the Theme row.
// The remaining ~70 static imports are tracked for migration in
// docs/APP-1-progress.md (follow-up to P0-7).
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

// ─── Radius (PRD §35.2) ────────────────────────────────────────────────────
export const radius = {
  none: 0,
  sm: 8,
  input: 12,
  button: 12,
  card: 20,
  sheet: 24,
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

// ─── Typography (PRD §33) ──────────────────────────────────────────────────
// Font families match keys registered with expo-font in `design-system/fonts.ts`.
export const fontFamily = {
  bodyLight: 'Jost_300Light',
  body: 'Jost_400Regular',
  bodyMedium: 'Jost_500Medium',
  bodySemibold: 'Jost_600SemiBold',
  bodyBold: 'Jost_700Bold',
  display: 'Raleway_400Regular',
  displayMedium: 'Raleway_500Medium',
  displayBold: 'Raleway_700Bold',
} as const;

type TypographyStyle = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  textTransform?: 'uppercase';
};

export const typography = {
  displayXL: {
    fontFamily: fontFamily.displayBold,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1.2, // -0.03em @ 40px
  },
  displayL: {
    fontFamily: fontFamily.displayBold,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.8,
  },
  h1: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.24,
  },
  h2: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 20,
    lineHeight: 24,
  },
  h3: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 16,
    lineHeight: 20,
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
    fontFamily: fontFamily.bodyMedium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.32,
    textTransform: 'uppercase' as const,
  },
  button: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.3,
  },
} satisfies Record<string, TypographyStyle>;

export type TypographyVariant = keyof typeof typography;

// ─── Motion (PRD §35.5) ────────────────────────────────────────────────────
export const motion = {
  fast: 120,
  base: 200,
  slow: 280,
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
