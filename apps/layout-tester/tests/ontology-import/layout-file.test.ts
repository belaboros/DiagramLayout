import { expect, test } from "vitest";
import { parseLayoutFile } from "../../src/ontology-import/layout-file.ts";
import { box, IRI, key, layoutText } from "./support.ts";

const [a, b, f, g] = ["a", "b", "f", "g"].map((name) => IRI + name) as [
  string,
  string,
  string,
  string,
];
const edge = key("property", "a", "uses", "b");
const route = {
  points: [
    [0, 0],
    [40, 60],
    [100, 0],
  ],
  label: { dx: 5, dy: -8 },
  placed: { source: { side: "top", at: 0.25 } },
};
const grid = {
  ...box(0, 0, 600, 400),
  bars: [b],
  columns: { class: `${IRI}C`, order: [b] },
  rows: { class: `${IRI}R` },
  classShapes: true,
};
/** Everything that the newest version can hold; each version takes what it knows. */
const everything = {
  nodes: { [a]: box(1, 2) },
  frames: { [f]: { ...box(3, 4), made: true, members: [a] } },
  grids: { [g]: grid },
  edges: { [edge]: route },
};

const read = (version: number, more: object = {}) =>
  parseLayoutFile(layoutText(version, { ...everything, ...more }));
const VERSIONS = [1, 2, 3, 4, 5, 6, 7];
const since = (version: number) => VERSIONS.filter((one) => one >= version);
const before = (version: number) => VERSIONS.filter((one) => one < version);

test.each(VERSIONS)("version %i has shapes and edges (AC-11)", (version) => {
  const file = read(version);
  expect(file.version).toBe(version);
  expect(file.nodes.get(a)).toEqual(box(1, 2));
  expect(file.edges.get(edge)).toMatchObject({
    points: route.points,
    label: { dx: 5, dy: -8 },
  });
});

test("frames come with version 2, and their members with version 3", () => {
  expect(read(1).frames.size).toBe(0);
  const empty = { box: box(3, 4), made: false, members: [] };
  expect(read(2).frames.get(f)).toEqual(empty);
  for (const version of since(3))
    expect(read(version).frames.get(f)).toEqual({
      box: box(3, 4),
      made: true,
      members: [a],
    });
});

test("grids come with version 4, and their headings with version 5", () => {
  for (const version of before(4)) expect(read(version).grids.size).toBe(0);
  const choice = {
    columns: { class: `${IRI}C`, order: [b] },
    rows: { class: `${IRI}R` },
  };
  expect(read(4).grids.get(g)?.choice).toEqual(choice);
  for (const version of since(5))
    expect(read(version).grids.get(g)?.choice).toEqual({
      ...choice,
      classShapes: true,
    });
});

test("placed ends come with version 6", () => {
  for (const version of VERSIONS)
    expect(read(version).edges.get(edge)?.placed).toEqual(
      version >= 6 ? route.placed : undefined,
    );
});

test("the settings of version 7 are ignored", () => {
  const settings = { lineShape: "orthogonal", autoLayout2: { grid: "?" } };
  expect(read(7, settings)).toEqual(read(7));
});

test("a grid of a higher level has only its box and bars", () => {
  const { classShapes, columns, rows, ...plain } = grid;
  expect([classShapes, columns, rows]).not.toContain(undefined);
  const file = parseLayoutFile(layoutText(6, { grids: { [g]: plain } }));
  expect(file.grids.get(g)).toEqual({ box: box(0, 0, 600, 400), bars: [b] });
});

test("a bar that also has its own box is not in the grid", () => {
  const file = parseLayoutFile(
    layoutText(6, { nodes: { [b]: box(0, 0) }, grids: { [g]: grid } }),
  );
  expect(file.grids.get(g)?.bars).toEqual([]);
});

test("a shape that is stored as a frame and as a grid is a frame", () => {
  const frames = { [g]: box(0, 0) };
  const file = parseLayoutFile(layoutText(6, { frames, grids: { [g]: grid } }));
  expect([file.frames.size, file.grids.size]).toEqual([1, 0]);
});

const point = (x: unknown) => ({
  edges: {
    [edge]: {
      points: [
        [0, 0],
        [x, 0],
      ],
    },
  },
});

test.each([
  ["no JSON", "{", "not valid JSON"],
  ["no object", "[]", "not an ontology layout"],
  ["another format", '{"format": "x", "version": 6}', "not an ontology layout"],
  ["a newer version", layoutText(8), "version 8"],
  ["a missing section", layoutText(6, { nodes: undefined }), "nodes"],
  ["a wrong box", layoutText(6, { nodes: { [a]: { x: 1 } } }), a],
  [
    "a wrong frame",
    layoutText(6, { frames: { [f]: { ...box(0, 0), members: 1 } } }),
    f,
  ],
  ["a wrong grid", layoutText(6, { grids: { [g]: box(0, 0) } }), g],
  [
    "a grid with one class",
    layoutText(6, { grids: { [g]: { ...grid, rows: undefined } } }),
    g,
  ],
  [
    "a wrong order",
    layoutText(6, {
      grids: { [g]: { ...grid, rows: { class: "R", order: 1 } } },
    }),
    g,
  ],
  ["a wrong point", layoutText(6, point("0")), edge],
  [
    "one point",
    layoutText(6, { edges: { [edge]: { points: [[0, 0]] } } }),
    edge,
  ],
  [
    "a wrong label",
    layoutText(6, { edges: { [edge]: { ...route, label: { dx: 1 } } } }),
    edge,
  ],
  [
    "a wrong end",
    layoutText(6, {
      edges: {
        [edge]: { ...route, placed: { target: { side: "top", at: 2 } } },
      },
    }),
    edge,
  ],
  [
    "a key twice",
    layoutText(6, { nodes: { [f]: box(0, 0) }, frames: { [f]: box(0, 0) } }),
    f,
  ],
])("%s is an error that says what is wrong", (_, text, reason) => {
  expect(() => parseLayoutFile(text)).toThrow(reason);
});
