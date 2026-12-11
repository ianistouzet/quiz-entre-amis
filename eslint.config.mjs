import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Browser code can be served over plain http (e.g. testing on a phone over
    // Wi-Fi), where secure-only APIs are missing and crash the page.
    files: ["src/components/**", "src/lib/client/**"],
    rules: {
      "no-restricted-properties": [
        "error",
        { object: "crypto", property: "randomUUID", message: "Not available on plain-http pages." },
        { object: "navigator", property: "clipboard", message: "Use copyText() from @/lib/client/copyText." },
      ],
    },
  },
  {
    files: ["src/lib/client/copyText.ts"],
    rules: { "no-restricted-properties": "off" },
  },
  {
    rules: {
      // A leading underscore marks a value that is dropped on purpose.
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
