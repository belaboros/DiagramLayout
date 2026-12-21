// `npm run check:size` (AC-22): bundles the built package with Vite, minified, without its dependencies, and fails
// if the JavaScript is not below the limit of ADR-1007. Run it after the build (the script does both).
import { ok } from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { build, type Rolldown } from "vite";

const LIBRARY = join(import.meta.dirname, "../..");
const ENTRY = join(LIBRARY, "dist/index.js");
const LIMIT_BYTES = 150_000;
const LIMIT = `${String(LIMIT_BYTES / 1000)} kB`;

/** Preact and edge-layouter are the host's or their own packages, so they don't count. */
function isDependency(id: string): boolean {
  return /^(preact|@diagram-layout\/edge-layouter)(\/|$)/.test(id);
}

function bytesOf(outputs: Rolldown.RolldownOutput[]): number {
  return outputs
    .flatMap((output) => output.output)
    .filter((chunk) => chunk.type === "chunk")
    .reduce((sum, chunk) => sum + Buffer.byteLength(chunk.code), 0);
}

ok(existsSync(ENTRY), "No dist/index.js: build the package first");
const result = await build({
  configFile: false,
  logLevel: "silent",
  build: {
    write: false,
    minify: true,
    lib: { entry: ENTRY, formats: ["es"], fileName: "index" },
    rolldownOptions: { external: isDependency },
  },
});
const bytes = bytesOf([result].flat() as Rolldown.RolldownOutput[]);
const kB = (bytes / 1000).toFixed(1);
ok(bytes < LIMIT_BYTES, `diagram-editor is ${kB} kB minified, limit ${LIMIT}`);
console.log(`diagram-editor is ${kB} kB minified (limit ${LIMIT})`);
