import { describe, expect, it } from "vitest";
import { coupling, cycles, overallResult, sdpViolations } from "./graph.mjs";
import { couplingMermaid, latestMarkdown, merge } from "./render.mjs";

const edge = (from, to, count = 1) => ({ from, to, count });
const component = (name) => ({
  name,
  ca: 0,
  ce: 0,
  instability: 0,
  relationalCohesion: 2,
  abstractness: 0.5,
  distance: 0.5,
  externalDeps: [],
});
const snapshot = (overrides = {}) => ({
  date: "2026-01-02",
  commit: "0123456789",
  languages: ["js-ts"],
  functions: { count: 2, ccAvg: 3, ccMax: 4, overWarn: [] },
  components: [component("a"), component("b")],
  dependencies: [edge("a", "b")],
  cycles: [],
  violations: [],
  ...overrides,
});

describe("graph", () => {
  it("counts Ca, Ce and instability per unit", () => {
    const metrics = coupling(
      ["a", "b", "c"],
      [edge("a", "b", 5), edge("a", "c"), edge("b", "c")],
    );
    expect(metrics.get("a")).toEqual({ ca: 0, ce: 2, instability: 1 });
    expect(metrics.get("b")).toEqual({ ca: 1, ce: 1, instability: 0.5 });
    expect(metrics.get("c")).toEqual({ ca: 2, ce: 0, instability: 0 });
  });

  it("finds cycles, and none in a tree", () => {
    const loop = [edge("a", "b"), edge("b", "c"), edge("c", "a")];
    expect(cycles(["a", "b", "c", "d"], loop)).toEqual([["a", "b", "c", "a"]]);
    expect(cycles(["a", "b", "c"], [edge("a", "b"), edge("a", "c")])).toEqual(
      [],
    );
  });

  it("reports a dependency on something less stable", () => {
    const edges = [
      edge("x", "a"),
      edge("y", "a"),
      edge("a", "b"),
      edge("b", "c"),
      edge("b", "d"),
    ];
    const metrics = coupling(["a", "b", "c", "d", "x", "y"], edges);
    expect(sdpViolations(edges, metrics).map((v) => v.detail)).toEqual([
      "a (I=0.33) -> b (I=0.67)",
    ]);
  });

  it.each([
    ["pass", {}],
    ["fail", { violations: [{ kind: "boundary", detail: "a -> b" }] }],
    ["fail", { components: [{ ...component("a"), ce: 8 }] }],
    ["warn", { components: [{ ...component("a"), ce: 5 }] }],
    ["warn", { components: [{ ...component("a"), relationalCohesion: 4.5 }] }],
  ])("gives the result %s", (expected, overrides) => {
    expect(overallResult(snapshot(overrides))).toBe(expected);
  });
});

describe("render", () => {
  it("merges the snapshots of two languages and recomputes the graph", () => {
    const other = snapshot({
      languages: ["python"],
      functions: { count: 2, ccAvg: 5, ccMax: 9, overWarn: [] },
      dependencies: [edge("a", "b", 2), edge("b", "a")],
    });
    const merged = merge([snapshot(), other]);
    expect(merged.languages).toEqual(["js-ts", "python"]);
    expect(merged.functions).toMatchObject({ count: 4, ccAvg: 4, ccMax: 9 });
    expect(merged.dependencies).toContainEqual(edge("a", "b", 3));
    expect(merged.cycles).toEqual([["a", "b", "a"]]);
    expect(merged.violations).toContainEqual({
      kind: "cycle",
      detail: "a -> b -> a",
    });
    expect(merged.result).toBe("fail");
  });

  it("draws forbidden edges red and names the change since the last snapshot", () => {
    const bad = snapshot({
      violations: [{ kind: "boundary", detail: "a -> b not in mayDependOn" }],
      result: "fail",
    });
    expect(couplingMermaid(bad)).toContain("linkStyle 0 stroke:#d00");
    const text = latestMarkdown("System", bad, snapshot({ result: "pass" }));
    expect(text).toContain("result pass → fail");
    expect(text).toContain("New violations: a -> b not in mayDependOn");
  });

  it("says so when there is nothing to measure", () => {
    expect(couplingMermaid(snapshot({ components: [] }))).toContain(
      "No components",
    );
  });
});
