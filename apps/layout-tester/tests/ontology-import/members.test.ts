import { expect, test } from "vitest";
import { parseLayoutFile } from "../../src/ontology-import/layout-file.ts";
import {
  settleLevels,
  type LevelFile,
} from "../../src/ontology-import/members.ts";
import { box, layoutText } from "./support.ts";

const frame = (...members: string[]) => ({ ...box(0, 0), members });
const made = (...members: string[]) => ({ ...frame(...members), made: true });
const level = (
  number: LevelFile["level"],
  sections: object,
  version = 6,
): LevelFile => ({
  level: number,
  name: `L${String(number)}`,
  file: parseLayoutFile(layoutText(version, sections)),
});
const missing = (number: LevelFile["level"]): LevelFile => ({
  level: number,
  name: `L${String(number)}`,
  problem: "Not found",
});
const nodes = { a: box(0, 0), b: box(0, 0), c: box(0, 0) };

test("a frame has the members of all levels up to the opened one (AC-36)", () => {
  const { parents, incomplete } = settleLevels([
    level(1, { frames: { F: made("a", "hidden") } }),
    level(2, { frames: { F: frame("b") } }),
    level(3, { nodes, frames: { F: frame("c") } }),
  ]);
  expect(Object.fromEntries(parents)).toEqual({ a: "F", b: "F", c: "F" });
  expect(incomplete).toEqual([]);
});

test("if two levels disagree, the lower one counts", () => {
  const { parents } = settleLevels([
    level(1, { frames: { F: made("a") } }),
    level(2, { nodes, frames: { F: frame(), E: made("a", "b") } }),
  ]);
  expect(Object.fromEntries(parents)).toEqual({ a: "F", b: "E" });
});

test("frames can be nested, but not in themselves", () => {
  const { parents } = settleLevels([
    level(1, { frames: { E: made("F"), F: made("E", "F") } }),
  ]);
  expect(Object.fromEntries(parents)).toEqual({ F: "E" });
});

test("the bars of a grid are in the grid, and a grid can be in a frame", () => {
  const grids = { G: { ...box(0, 0), bars: ["x", "y"] } };
  const choice = { columns: { class: "C" }, rows: { class: "R" } };
  const { parents, grids: settings } = settleLevels([
    level(1, { grids: { G: { ...grids.G, ...choice } } }),
    level(2, { grids, frames: { F: made("G", "x") } }),
  ]);
  expect(Object.fromEntries(parents)).toEqual({ x: "G", y: "G", G: "F" });
  expect(settings.get("G")).toEqual({ level: 1, ...choice });
});

test("a missing file is reported with the frames that it can have members of", () => {
  const { parents, incomplete } = settleLevels([
    level(1, { frames: { F: made("a") } }),
    missing(2),
    level(3, { nodes, frames: { F: frame(), E: frame(), D: made("c") } }),
  ]);
  expect(Object.fromEntries(parents)).toEqual({ a: "F", c: "D" });
  expect(incomplete).toEqual([
    { name: "L2", problem: "Not found", frames: ["E", "F"] },
  ]);
});

test("a missing file doesn't matter if all frames are from higher levels", () => {
  const { incomplete } = settleLevels([
    missing(1),
    level(2, { nodes, frames: { F: made("a") } }),
  ]);
  expect(incomplete).toEqual([]);
});

test("versions 1 and 2 don't list members, also in the opened file", () => {
  const { incomplete } = settleLevels([
    level(1, {}, 1),
    level(2, { frames: { F: box(0, 0) } }, 2),
  ]);
  expect(incomplete).toEqual([
    { name: "L1", problem: "Version 1 doesn't list members", frames: ["F"] },
    { name: "L2", problem: "Version 2 doesn't list members", frames: ["F"] },
  ]);
});
