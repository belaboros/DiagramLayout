import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registerAlgorithm, type Algorithm } from "../../src/index.ts";
import { approve } from "./approve.ts";
import { drawPictures } from "./pictures.ts";
import { expectedFile, FOLDER } from "./store.ts";

const ALGORITHM = "center-to-center";
let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "layouts-"));
  cpSync(join(FOLDER, "diagrams"), join(folder, "diagrams"), {
    recursive: true,
  });
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

const stored = (name: string, algorithm = ALGORITHM) =>
  readFileSync(expectedFile({ name, algorithm }, folder), "utf8");

/** The section of the page about one diagram. */
function sectionOf(page: string, name: string, algorithm = ALGORITHM): string {
  const start = page.indexOf(`id="${name}-${algorithm}"`);
  expect(start).toBeGreaterThan(0);
  return page.slice(start, page.indexOf("</section>", start));
}
const countPictures = (html: string) => html.split('role="img"').length - 1;

describe("the picture command", () => {
  it("draws every new diagram once per algorithm, and writes no expected layout", () => {
    const page = drawPictures(folder);
    expect(countPictures(page)).toBe(36);
    expect(sectionOf(page, "tree")).toContain("not approved yet");
    expect(() => stored("tree")).toThrow(/ENOENT/);
  });

  it("shows old and new side by side for exactly the changed diagrams", () => {
    const moved: Algorithm = {
      id: "test-moved",
      name: "Moved",
      route: ({ edges }) =>
        Object.fromEntries(
          edges.map(({ id }) => [
            id,
            [
              [0, 0],
              [50, shift],
            ],
          ]),
        ),
    };
    let shift = 0;
    const remove = registerAlgorithm(moved);
    approve(["tree", "dense"], folder);
    const before = stored("dense", moved.id);
    shift = 5;
    const page = drawPictures(folder);
    remove();
    const changed = sectionOf(page, "dense", moved.id);
    expect(countPictures(changed)).toBe(2);
    expect(changed).toContain("28 edges changed");
    // The other algorithm didn't change.
    expect(countPictures(sectionOf(page, "tree"))).toBe(1);
    expect(sectionOf(page, "tree")).toContain("As approved");
    expect(stored("dense", moved.id)).toBe(before);
  });

  it("shows texts of a diagram as text", () => {
    expect(drawPictures(folder)).not.toContain("<script");
  });
});

describe("the approve command", () => {
  it("writes only the diagrams it is given", () => {
    const written = approve(["tree"], folder);
    expect(written).toEqual([
      expectedFile({ name: "tree", algorithm: ALGORITHM }, folder),
      expectedFile(
        { name: "tree", algorithm: `${ALGORITHM}-improved` },
        folder,
      ),
      expectedFile({ name: "tree", algorithm: "orthogonal" }, folder),
    ]);
    expect(JSON.parse(stored("tree"))).toHaveProperty("root-a");
    expect(() => stored("dense")).toThrow(/ENOENT/);
    expect(sectionOf(drawPictures(folder), "tree")).not.toContain(
      "not approved yet",
    );
  });

  it("writes nothing without a name or with an unknown one", () => {
    expect(() => approve([], folder)).toThrow(/name/);
    expect(() => approve(["tree", "nope"], folder)).toThrow(/nope/);
    expect(() => stored("tree")).toThrow(/ENOENT/);
  });
});
