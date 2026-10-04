// Type shims for CSS assets consumed by the Expo Router web target.
// React Native (iOS/Android) does not use these; this file exists only so
// `tsc --noEmit` succeeds across the template's web-only files.

declare module '*.css';
declare module '*.module.css' {
  const classes: Record<string, string>;
  export default classes;
}
