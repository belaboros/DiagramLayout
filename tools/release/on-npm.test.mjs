// Which package versions the release still has to publish (spec 0003, FR-4 as narrowed in idea Q25; task F1).
import { describe, expect, it } from "vitest";
import { isPublished, planRelease } from "./on-npm.mjs";

const LAYOUTER = {
  key: "edge_layouter",
  name: "@diagram-layout/edge-layouter",
};
const EDITOR = {
  key: "diagram_editor",
  name: "@diagram-layout/diagram-editor",
};

function plan(layouterOnNpm, editorOnNpm) {
  return planRelease([
    { ...LAYOUTER, version: "0.1.0", published: layouterOnNpm },
    { ...EDITOR, version: "0.1.0", published: editorOnNpm },
  ]);
}

describe("planRelease", () => {
  it("publishes both when neither is on npm", () => {
    expect(plan(false, false)).toEqual({
      problem: null,
      actions: { edge_layouter: "publish", diagram_editor: "publish" },
    });
  });

  it("skips edge-layouter on a re-run after only diagram-editor failed", () => {
    expect(plan(true, false)).toEqual({
      problem: null,
      actions: { edge_layouter: "skip", diagram_editor: "publish" },
    });
  });

  it("refuses when both versions are on npm", () => {
    expect(plan(true, true).problem).toMatch(/already on npm.*bump/);
  });

  it("refuses when only diagram-editor is on npm (not a re-run of this workflow)", () => {
    expect(plan(false, true).problem).toMatch(
      /diagram-editor@0\.1\.0 is on npm/,
    );
  });
});

describe("isPublished", () => {
  const view = (result) => () => result;

  it("is true when npm view prints the version", () => {
    expect(
      isPublished(
        "p",
        "1.0.0",
        view({ status: 0, stdout: "1.0.0\n", stderr: "" }),
      ),
    ).toBe(true);
  });

  it("is false for E404", () => {
    expect(
      isPublished(
        "p",
        "1.0.0",
        view({ status: 1, stdout: "", stderr: "npm error code E404\n" }),
      ),
    ).toBe(false);
  });

  it("is false when npm prints nothing for a package without that version", () => {
    expect(
      isPublished("p", "9.9.9", view({ status: 0, stdout: "", stderr: "" })),
    ).toBe(false);
  });

  it("throws for any other npm failure", () => {
    expect(() =>
      isPublished(
        "p",
        "1.0.0",
        view({ status: 1, stdout: "", stderr: "npm error code ETIMEDOUT\n" }),
      ),
    ).toThrow(/Could not ask npm whether p@1\.0\.0 exists/);
  });
});
