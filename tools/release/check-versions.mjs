#!/usr/bin/env node
// `node tools/release/check-versions.mjs` (spec 0003, AC-2; ADR-1007): both published packages carry the same
// version, below 1.0.0, and diagram-editor depends on exactly that version of edge-layouter. Also the pre-commit
// hook `release-versions`. Prints each problem and exits with 1 if there is one.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(import.meta.dirname, "../..");
const LAYOUTER = "@diagram-layout/edge-layouter";
const PLAIN = /^0\.\d+\.\d+$/;

/** Reads the manifests of edge-layouter and diagram-editor in this repo. */
export function readManifests(root = ROOT) {
  const read = (lib) =>
    JSON.parse(readFileSync(join(root, "libs", lib, "package.json"), "utf8"));
  return { layouter: read("edge-layouter"), editor: read("diagram-editor") };
}

/** The problems of the two manifests; empty if they are in lockstep. */
export function checkVersions({ layouter, editor }) {
  const problems = [];
  if (layouter.version !== editor.version) {
    problems.push(
      `The versions differ: ${layouter.version} and ${editor.version}; both packages must carry the same one.`,
    );
  } else if (!PLAIN.test(layouter.version)) {
    problems.push(
      `Version ${layouter.version} must be a plain x.y.z below 1.0.0 (FR-3).`,
    );
  }
  const pin = editor.dependencies?.[LAYOUTER];
  if (pin === undefined) {
    problems.push(`diagram-editor does not depend on ${LAYOUTER}.`);
  } else if (pin !== layouter.version) {
    problems.push(
      `diagram-editor depends on ${LAYOUTER} "${pin}"; it must be exactly "${layouter.version}".`,
    );
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = checkVersions(readManifests());
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  console.log("Both packages carry the same version and pin.");
}
