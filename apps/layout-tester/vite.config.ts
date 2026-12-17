import { defaultClientConditions, defineConfig } from "vite";

/** Builds the user interface into dist/, with the source of the libraries (ADR-1002). */
export default defineConfig({
  root: `${import.meta.dirname}/src/app-shell`,
  resolve: { conditions: ["source", ...defaultClientConditions] },
  build: {
    outDir: `${import.meta.dirname}/dist`,
    emptyOutDir: true,
    // The server blocks data: addresses.
    assetsInlineLimit: 0,
  },
});
