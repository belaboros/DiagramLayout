import { defaultClientConditions, defineConfig } from "vite";

/** Serves the page that embeds the editor, from the source of the libraries (ADR-1002). */
export default defineConfig({
  root: `${import.meta.dirname}/page`,
  resolve: { conditions: ["source", ...defaultClientConditions] },
  server: { host: "127.0.0.1", port: 5187, strictPort: true },
});
