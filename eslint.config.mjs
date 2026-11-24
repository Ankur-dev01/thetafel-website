import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The Expo app is a separate project with its own eslint config and package.json.
    "thetafel-mobile/**",
    "_legacy_c1_c4/**",
    // Generated Playwright output (HTML report bundles, traces) — not source code.
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
