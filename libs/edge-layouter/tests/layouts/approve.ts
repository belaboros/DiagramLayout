// The only code that writes expected layouts (ADR-1003). Run it only after the user has approved the pictures:
// npm run approve -w libs/edge-layouter -- <diagram>...
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Routes } from "../../src/index.ts";
import { layOutAll } from "./compare.ts";
import { expectedFile, FOLDER } from "./store.ts";

/** Stores the present layouts of these diagrams, with every algorithm. Returns the files. */
export function approve(names: readonly string[], folder = FOLDER): string[] {
  const all = layOutAll(folder);
  const known = new Set(all.map(({ name }) => name));
  const unknown = names.filter((name) => !known.has(name));
  if (names.length === 0 || unknown.length > 0)
    throw new Error(
      `Give the name of each approved diagram. Unknown: ${unknown.join(", ") || "-"}. Known: ${[...known].join(", ")}`,
    );
  return all
    .filter(({ name }) => names.includes(name))
    .map((one) => {
      const file = expectedFile(one, folder);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, textOf(one.routes));
      return file;
    });
}

/** One line per edge, so a difference in git shows which edges changed. */
function textOf(routes: Routes): string {
  const lines = Object.entries(routes).map(
    ([id, route]) => `  ${JSON.stringify(id)}: ${JSON.stringify(route)}`,
  );
  return `{\n${lines.join(",\n")}\n}\n`;
}

if (import.meta.main)
  for (const file of approve(process.argv.slice(2)))
    console.log(`Approved: ${file}`);
