// Which shape is in which frame or grid. A layout file lists only what its own level adds, so the files of the
// lower levels are needed too (FR-33).
import type { FrameEntry, GridChoice, LayoutFile } from "./layout-file.ts";
import { byCode, type Level } from "./ontology.ts";

/** The file of one level, or the reason why there is none. */
export type LevelFile = { level: Level; name: string } & (
  { file: LayoutFile } | { problem: string }
);

/** What a grid shows, and the level that says so. */
export interface DefinedGrid extends GridChoice {
  level: Level;
}

/** A file that can't tell the members that it adds to these frames. */
export interface Incomplete {
  name: string;
  problem: string;
  frames: string[];
}

export interface SettledLevels {
  /** Member to frame, and bar to grid. */
  parents: ReadonlyMap<string, string>;
  /** Not every grid: only those that a file describes. */
  grids: ReadonlyMap<string, DefinedGrid>;
  incomplete: Incomplete[];
}

/** Version 3 was the first with members. */
const FIRST_WITH_MEMBERS = 3;

type Parents = Map<string, string>;

/** True if `key` is `around`, or in it. */
function isIn(parents: Parents, key: string, around: string): boolean {
  let one: string | undefined = key;
  while (one !== undefined && one !== around) one = parents.get(one);
  return one === around;
}

function addMembers(
  parents: Parents,
  opened: LayoutFile,
  frames: ReadonlyMap<string, FrameEntry>,
) {
  const { nodes, grids } = opened;
  const isShown = (key: string) =>
    nodes.has(key) || grids.has(key) || opened.frames.has(key);
  const inOrder = [...frames].toSorted(([a], [b]) => byCode(a, b));
  for (const [frame, { members }] of inOrder) {
    if (!opened.frames.has(frame)) continue;
    for (const member of members)
      if (
        isShown(member) &&
        !parents.has(member) &&
        !isIn(parents, frame, member)
      )
        parents.set(member, frame);
  }
}

function problemOf(one: LevelFile): string | undefined {
  if ("problem" in one) return one.problem;
  const { version } = one.file;
  return version < FIRST_WITH_MEMBERS
    ? `Version ${String(version)} doesn't list members`
    : undefined;
}

/** The files that can't tell all members of the frames that are shown. */
function incompleteFiles(
  levels: readonly LevelFile[],
  opened: LayoutFile,
): Incomplete[] {
  const madeAt = new Map<string, Level>();
  for (const one of levels.toReversed()) {
    if ("problem" in one) continue;
    for (const [frame, { made }] of one.file.frames)
      if (made) madeAt.set(frame, one.level);
  }
  return levels.flatMap((one) => {
    const problem = problemOf(one);
    if (problem === undefined) return [];
    // A level can't add members to a frame that a higher level makes.
    const frames = [...opened.frames.keys()]
      .filter((frame) => (madeAt.get(frame) ?? 0) < one.level)
      .toSorted(byCode);
    return frames.length > 0 ? [{ name: one.name, problem, frames }] : [];
  });
}

/** `levels` go from 1 to the opened one. On a conflict the lower level counts. */
export function settleLevels(levels: readonly LevelFile[]): SettledLevels {
  const last = levels.at(-1);
  if (!last || "problem" in last) throw new Error("There is no layout file");
  const opened = last.file;
  const parents: Parents = new Map(
    [...opened.grids].flatMap(([grid, { bars }]) =>
      bars.map((bar) => [bar, grid]),
    ),
  );
  const grids = new Map<string, DefinedGrid>();
  for (const one of levels) {
    if ("problem" in one) continue;
    addMembers(parents, opened, one.file.frames);
    for (const [grid, { choice }] of one.file.grids)
      if (choice && !grids.has(grid))
        grids.set(grid, { ...choice, level: one.level });
  }
  return { parents, grids, incomplete: incompleteFiles(levels, opened) };
}
