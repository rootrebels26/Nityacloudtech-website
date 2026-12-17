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
    ".next-dev/**",
    ".next-prod/**",
    ".next-prod2/**",
    ".next-prod3/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/mediapipe/**",
  ]),
]);

export default eslintConfig;
