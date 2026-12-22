import { expect, test } from "vitest";
import { exportName } from "../../src/app-shell/export-name.ts";

test.each([
  ["tree.drawio", undefined, "tree.svg"],
  ["tree.drawio", "Page-2", "tree-Page-2.svg"],
  ["tree.drawio", "a/b:c", "tree-a-b-c.svg"],
  ["dir/tree.drawio", undefined, "tree.svg"],
  ["dir\\sub\\tree.drawio", undefined, "tree.svg"],
  ["archive.tar.gz", undefined, "archive.tar.svg"],
  ["layout", undefined, "layout.svg"],
  ['a*b?c"d<e>f|g.drawio', undefined, "a-b-c-d-e-f-g.svg"],
  ["tab\there.drawio", "p\u0001q", "tab-here-p-q.svg"],
  [".drawio", undefined, "diagram.svg"],
  [undefined, undefined, "diagram.svg"],
  [undefined, "Page-2", "diagram.svg"],
])("%s with page %s is exported as %s (AC-10)", (path, page, name) => {
  expect(exportName(path, page)).toBe(name);
});
