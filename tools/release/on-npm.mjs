#!/usr/bin/env node
// `node tools/release/on-npm.mjs` (spec 0003, FR-4 as narrowed in idea Q25; ADR-1010): asks npm which of the two
// package versions exist and decides what the release publishes. Neither on npm: publish both. Only edge-layouter
// on npm: a re-run after the diagram-editor publish failed, so skip edge-layouter. Anything else: refuse (exit 1).
// Prints one line per package and writes `edge_layouter=publish|skip` and `diagram_editor=…` to $GITHUB_OUTPUT.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readManifests } from "./check-versions.mjs";

const npmView = (spec) =>
  spawnSync("npm", ["view", spec, "version"], { encoding: "utf8" });

/** True if `name@version` is on npm, false for E404; throws if npm can't tell. */
export function isPublished(name, version, view = npmView) {
  const spec = `${name}@${version}`;
  const result = view(spec);
  if (result.status === 0) return result.stdout.trim() !== "";
  if (/E404/.test(result.stderr ?? "")) return false;
  throw new Error(
    `Could not ask npm whether ${spec} exists:\n${result.stderr ?? ""}`,
  );
}

/**
 * The action per package (`publish` or `skip`) for [edge-layouter, diagram-editor], in publish order,
 * or a problem that refuses the release.
 */
export function planRelease([layouter, editor]) {
  const refuse = (problem) => ({ problem, actions: null });
  if (editor.published && layouter.published) {
    return refuse(
      `${layouter.name}@${layouter.version} and ${editor.name}@${editor.version} are already on npm; bump the version (docs/releasing.md).`,
    );
  }
  if (editor.published) {
    return refuse(
      `${editor.name}@${editor.version} is on npm but ${layouter.name}@${layouter.version} is not; this is not a re-run of a release (docs/releasing.md).`,
    );
  }
  return {
    problem: null,
    actions: {
      [layouter.key]: layouter.published ? "skip" : "publish",
      [editor.key]: "publish",
    },
  };
}

function main() {
  const { layouter, editor } = readManifests();
  const packages = [
    { key: "edge_layouter", manifest: layouter },
    { key: "diagram_editor", manifest: editor },
  ].map(({ key, manifest: { name, version } }) => ({
    key,
    name,
    version,
    published: isPublished(name, version),
  }));
  const { problem, actions } = planRelease(packages);
  if (problem) {
    console.error(`::error::${problem}`);
    process.exit(1);
  }
  for (const { key, name, version } of packages) {
    console.log(`${name}@${version}: ${actions[key]}`);
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${actions[key]}\n`);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
