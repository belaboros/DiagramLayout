// Lockstep versions of the two published packages (spec 0003, AC-2; ADR-1007).
import { describe, expect, it } from "vitest";
import { checkVersions, readManifests } from "./check-versions.mjs";

const LAYOUTER = "@diagram-layout/edge-layouter";

function manifests({
  layouter = "0.1.0",
  editor = "0.1.0",
  pin = "0.1.0",
} = {}) {
  return {
    layouter: { name: LAYOUTER, version: layouter },
    editor: {
      name: "@diagram-layout/diagram-editor",
      version: editor,
      dependencies: pin === null ? {} : { [LAYOUTER]: pin },
    },
  };
}

describe("checkVersions", () => {
  it("passes for equal versions below 1.0.0 and an exact pin", () => {
    expect(checkVersions(manifests())).toEqual([]);
    expect(
      checkVersions(
        manifests({ layouter: "0.12.3", editor: "0.12.3", pin: "0.12.3" }),
      ),
    ).toEqual([]);
  });

  it("fails when the versions differ", () => {
    const problems = checkVersions(
      manifests({ editor: "0.2.0", pin: "0.1.0" }),
    );
    expect(problems).toEqual([expect.stringContaining("0.1.0 and 0.2.0")]);
  });

  it("fails at 1.0.0 and above", () => {
    const problems = checkVersions(
      manifests({ layouter: "1.0.0", editor: "1.0.0", pin: "1.0.0" }),
    );
    expect(problems).toEqual([expect.stringContaining("below 1.0.0")]);
  });

  it("fails for a version that is not plain x.y.z", () => {
    const problems = checkVersions(
      manifests({
        layouter: "0.1.0-rc.1",
        editor: "0.1.0-rc.1",
        pin: "0.1.0-rc.1",
      }),
    );
    expect(problems).toEqual([expect.stringContaining("0.1.0-rc.1")]);
  });

  it.each(["^0.1.0", "~0.1.0", "0.1.x", "0.0.9"])(
    "fails when the pin is %s",
    (pin) => {
      const problems = checkVersions(manifests({ pin }));
      expect(problems).toEqual([expect.stringContaining(`"${pin}"`)]);
    },
  );

  it("fails when diagram-editor does not depend on edge-layouter", () => {
    const problems = checkVersions(manifests({ pin: null }));
    expect(problems).toEqual([expect.stringContaining("does not depend")]);
  });

  it("reads the manifests of this repo, which pass", () => {
    expect(checkVersions(readManifests())).toEqual([]);
  });
});
