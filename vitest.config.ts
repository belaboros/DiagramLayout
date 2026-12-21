// js-ts tests and coverage threshold (ADR-1004). End-to-end tests are *.spec.ts and run in Playwright.
import { defaultClientConditions, defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // `source`: workspace libraries are used from their TypeScript source, not from dist/ (ADR-1002).
  resolve: { conditions: ["source", ...defaultClientConditions] },
  ssr: { resolve: { conditions: ["source", ...defaultServerConditions] } },
  test: {
    include: [
      "{apps,libs}/*/{src,tests}/**/*.test.{ts,tsx}",
      "tools/monorepo/**/*.test.mjs",
      "tools/quality/**/*.test.{ts,mjs}",
      "tools/release/**/*.test.mjs",
    ],
    coverage: {
      provider: "v8",
      include: [
        "{apps,libs}/*/src/**/*.{ts,tsx}",
        "tools/quality/js-ts/sample/*.ts",
      ],
      exclude: ["**/*.test.{ts,tsx}"],
      thresholds: { lines: 80 },
    },
  },
});
