import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, it } from "vitest";
import type { Times } from "./measure.ts";

/** CI machines are slower and shared. */
const SLOWER = process.env["CI"] ? 4 : 1;
/** Other tests run at the same time and only ever add time, so a new process may try again. */
const RETRIES = 3;
const MEASURE = join(import.meta.dirname, "measure.ts");

/** Spec 0001, AC-33, spec 0002, AC-16, and spec 0008, AC-13: limits in ms for all edges and for one step of dragging a shape. */
it.each([
  ["center-to-center", 100, 50, ["1"]],
  ["center-to-center-improved", 500, 50, ["1"]],
  // The slowest of the random diagrams 1 to 40 with this algorithm, and its slowest shape.
  ["center-to-center-improved", 500, 50, ["21", "s105"]],
  ["orthogonal", 500, 50, ["1"]],
  // The slowest of the ones with separate shapes 1 to 40, and its slowest shape.
  ["orthogonal", 500, 50, ["apart-1", "s153"]],
  ["orthogonal", 500, 50, ["21", "s105"]],
])(
  "%s lays out 300 edges between 200 shapes within %d ms, and the edges of one shape within %d ms: diagram %j",
  { retry: RETRIES },
  (algorithm, all, step, diagram) => {
    const output = execFileSync(
      process.execPath,
      [MEASURE, algorithm, ...diagram],
      { encoding: "utf8" },
    );
    const times = JSON.parse(output) as Times;
    expect(times.all).toBeLessThan(all * SLOWER);
    expect(times.step).toBeLessThan(step * SLOWER);
  },
);
