// @vitest-environment jsdom
import { expect, test } from "vitest";
import { readPages } from "../../src/drawio-import/read-text.ts";
import {
  compressed,
  fixture,
  model,
  pagesFile,
  withCompressedPage,
} from "./support.ts";

const BOX = `<mxCell id="a" value="Box" vertex="1" parent="1"/>`;

/** The names of the pages, and the texts of the cells of each. */
async function contentOf(text: string) {
  const pages = readPages(text);
  return Promise.all(
    pages.map(async ({ name, model: read }) => {
      const cells = (await read()).querySelectorAll("mxCell[value]");
      return [name, Array.from(cells, (cell) => cell.getAttribute("value"))];
    }),
  );
}

const SAMPLE_TEXTS = [
  "Container",
  "Inside 1",
  "Inside 2",
  "inside",
  "Rectangle",
  "Rounded",
  "Pill",
  "Ellipse",
  "<b>Bold</b><br>&amp; more",
  "Cylinder",
  "dashed",
  "bends",
];

test.each(["clipboard.txt", "clipboard.html"] as const)(
  "what draw.io desktop puts on the clipboard is read: %s (AC-14)",
  async (name) => {
    expect(await contentOf(fixture(name))).toEqual([["Page-1", SAMPLE_TEXTS]]);
  },
);

test("a file is read the same compressed and uncompressed (AC-13)", async () => {
  const file = fixture("shapes.drawio");
  const [page] = await contentOf(file);
  expect(page?.[0]).toBe("Shapes");
  expect(new Set(page?.[1])).toEqual(new Set(SAMPLE_TEXTS));
  const packed = withCompressedPage(file);
  expect(packed).not.toContain("mxCell");
  expect(await contentOf(packed)).toEqual([page]);
});

test("all pages are listed with their names, and each is read alone", async () => {
  const text = pagesFile([
    ["First &amp; best", model(BOX)],
    ["Second", compressed(model(BOX))],
    ["", ""],
    ["Broken", "not base64!"],
  ]);
  const pages = readPages(text);
  expect(pages.map(({ name }) => name)).toEqual([
    "First & best",
    "Second",
    "Page-3",
    "Broken",
  ]);
  expect((await pages[1]?.model())?.querySelectorAll("mxCell")).toHaveLength(3);
  expect((await pages[2]?.model())?.childElementCount).toBe(0);
  await expect(pages[3]?.model()).rejects.toThrow(
    "The page Broken is damaged and can't be unpacked",
  );
});

test.each([
  ["with a header", `\uFEFF<?xml version="1.0"?>\n<!-- a -->\n${model(BOX)}\n`],
  ["URL-encoded", encodeURIComponent(model(BOX))],
  ["as text of HTML", `<p>${model(BOX).replaceAll("<", "&lt;")}</p>`],
])("the XML of a model is read %s", async (_, text) => {
  expect(await contentOf(text)).toEqual([["Page-1", ["Box"]]]);
});

test.each([
  ["", "isn't a draw.io diagram"],
  ["Just a sentence.", "isn't a draw.io diagram"],
  ["100%3C", "isn't a draw.io diagram"],
  ["<p>Some <b>text</b></p>", "isn't a draw.io diagram"],
  ['<svg xmlns="http://www.w3.org/2000/svg"/>', "isn't a draw.io diagram"],
  ["<mxfile></mxfile>", "has no pages"],
  [fixture("shapes.drawio").slice(0, 900), "XML is damaged"],
  ["%3CmxGraphModel%3E%ZZ", "damaged"],
])("other text is refused with the reason: %j (AC-16)", (text, reason) => {
  expect(() => readPages(text)).toThrow(reason);
});

test("a page that would unpack to a huge text is refused", async () => {
  const [page] = readPages(
    pagesFile([["Bomb", compressed("a".repeat(50 * 1024 * 1024 + 1))]]),
  );
  await expect(page?.model()).rejects.toThrow("larger than 50 MB");
});

test("a page that unpacks to something else is refused", async () => {
  const [page] = readPages(pagesFile([["Odd", compressed("<p/>")]]));
  await expect(page?.model()).rejects.toThrow("The page Odd is damaged");
});
