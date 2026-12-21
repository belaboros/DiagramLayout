// js-ts quality gate (ADR-1004). Complexity: warn above 10, fail above 15 (metrics/README.md).
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";
import sonarjs from "eslint-plugin-sonarjs";
import security from "eslint-plugin-security";

// The security preset only warns, and warnings do not fail the gate.
const securityErrors = Object.fromEntries(
  Object.keys(security.configs.recommended.rules).map((rule) => [
    rule,
    "error",
  ]),
);

export default defineConfig(
  {
    ignores: ["**/node_modules/**", "coverage/**", "**/dist/**", ".claude/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  sonarjs.configs.recommended,
  security.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      complexity: ["error", 15],
      "sonarjs/cyclomatic-complexity": ["warn", { threshold: 10 }],
      "sonarjs/cognitive-complexity": ["error", 15],
      "max-depth": ["error", 4],
      "max-params": ["error", 5],
      "max-lines-per-function": ["warn", 80],
    },
  },
  {
    files: ["**/*.{cjs,mjs}"],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    files: ["**/*.{cjs,mjs}"],
    languageOptions: { globals: { console: "readonly", process: "readonly" } },
  },
  {
    files: ["**/*.cjs"],
    languageOptions: {
      sourceType: "commonjs",
      globals: { require: "readonly", module: "writable" },
    },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    files: ["{apps,libs}/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
    rules: securityErrors,
  },
  {
    // The compiler checks keys in TypeScript (noUncheckedIndexedAccess); this rule would flag every
    // points[i]. It stays on for plain JavaScript.
    files: ["**/*.{ts,tsx,mts,cts}"],
    rules: { "security/detect-object-injection": "off" },
  },
  {
    // Developer commands and tests that read and write only the layout files of this repo, or a copy of them
    // in a temporary folder (ADR-1003), and the package and release checks, which write to their own temporary folder.
    // Nothing here is shipped.
    files: [
      "libs/edge-layouter/tests/{layouts,package}/*.ts",
      "libs/diagram-editor/tests/package/*.ts",
    ],
    rules: { "security/detect-non-literal-fs-filename": "off" },
  },
  {
    // Opening files that the user names is the job of the tester's server. Only these files touch the file system:
    // the sandbox checks every path against the start folder (spec 0001, AC-10), and its tests write to a temporary one.
    files: [
      "apps/layout-tester/src/server/sandbox.ts",
      "apps/layout-tester/tests/folder.ts",
    ],
    rules: { "security/detect-non-literal-fs-filename": "off" },
  },
  {
    // Repo tooling reads the files and patterns the repo's own configuration names, and runs git.
    files: ["tools/**", ".dependency-cruiser.cjs"],
    rules: {
      "security/detect-non-literal-fs-filename": "off",
      "security/detect-non-literal-regexp": "off",
      "security/detect-object-injection": "off",
      "sonarjs/no-os-command-from-path": "off",
    },
  },
);
