import { describe, expect, it } from "vitest";
import { layoutEdges, listAlgorithms } from "../../src/index.ts";
import { brokenRules } from "../rules.ts";
import { changesOf, layOutAll, type LaidOutDiagram } from "./compare.ts";
import { loadDiagrams } from "./store.ts";

const diagrams = loadDiagrams();
const laidOut = layOutAll();

it("cover every kind of diagram of FR-29", () => {
  expect(diagrams.map(({ name }) => name)).toEqual(
    expect.arrayContaining([
      "tree",
      "org-chart",
      "cycle",
      "dense",
      "parallel-edges",
      "self-loops",
      "overlapping",
      "outlines",
      "nested-containers",
      "ontology-frames",
      "ontology-grid",
    ]),
  );
  const outlines = diagrams.flatMap(({ input }) =>
    input.shapes.map(({ outline }) =>
      outline.kind === "rect" && outline.radius > 0 ? "rounded" : outline.kind,
    ),
  );
  expect(new Set(outlines)).toEqual(
    new Set(["rect", "rounded", "pill", "ellipse", "diamond"]),
  );
});

it("are laid out with every algorithm", () => {
  expect(laidOut).toHaveLength(diagrams.length * listAlgorithms().length);
});

describe.each(laidOut)("$name with $algorithm", (one) => {
  it("has the layout the user approved", () => {
    expect(changesOf(one)).toEqual([]);
  });
});

describe.each(diagrams)("$name", ({ input, keep }) => {
  const algorithm = "center-to-center";

  it("keeps the general rules", () => {
    const kept = new Set(keep);
    const edges = input.edges.filter(({ id }) => !kept.has(id));
    const routes = layoutEdges(input, { algorithm, keep });
    expect(brokenRules({ ...input, edges }, routes)).toEqual([]);
  });

  it("is laid out the same way twice, and kept edges stay", () => {
    const before = structuredClone(input);
    const routes = layoutEdges(input, { algorithm, keep });
    expect(layoutEdges(input, { algorithm, keep })).toEqual(routes);
    expect(input).toEqual(before);
    for (const { id, points } of input.edges)
      if (keep.includes(id)) expect(routes[id]).toEqual(points);
  });
});

describe("the comparison", () => {
  const routes = {
    ab: [
      [0, 0],
      [50, 0],
    ],
    bc: [
      [9, 9],
      [99, 9],
    ],
  } satisfies LaidOutDiagram["routes"];
  const one: LaidOutDiagram = {
    name: "sample",
    algorithm: "test",
    routes,
    expected: structuredClone(routes),
    input: { shapes: [], edges: [] },
    title: "Sample",
  };

  it("accepts differences of rounding only", () => {
    const expected = {
      ...routes,
      ab: [
        [0, 0.01],
        [50, 0],
      ] as typeof routes.ab,
    };
    expect(changesOf({ ...one, expected })).toEqual([]);
  });

  it("names the diagram and the edge that differs by 5 units", () => {
    const expected = {
      ...routes,
      bc: [
        [9, 14],
        [99, 9],
      ] as typeof routes.bc,
    };
    const changes = changesOf({ ...one, expected });
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatch(/sample.*test.*"bc"/);
  });

  it("notices missing edges, new edges and other numbers of points", () => {
    const { ab } = routes;
    const expected = { ab: [...ab, ...ab], cd: ab };
    expect(changesOf({ ...one, expected }).join()).toMatch(/"ab".*"cd".*"bc"/);
  });

  it("reports a diagram without an approved layout", () => {
    expect(changesOf({ ...one, expected: undefined })).toEqual([
      expect.stringMatching(/sample.*no approved layout/),
    ]);
  });
});
