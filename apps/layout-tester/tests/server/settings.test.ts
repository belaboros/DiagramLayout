import path from "node:path";
import { expect, test } from "vitest";
import { readSettings } from "../../src/server/index.ts";
import { folderWith } from "./support.ts";

test("without variables the current folder, port 5179 and the browser are used", () => {
  const cwd = folderWith({});
  const expected = { root: cwd, port: 5179, openBrowser: true };
  expect(readSettings({}, cwd)).toEqual(expected);
  expect(
    readSettings({ LAYOUT_TESTER_ROOT: "", LAYOUT_TESTER_PORT: " " }, cwd),
  ).toEqual(expected);
});

test("a relative start folder counts from where npm was started", () => {
  const cwd = folderWith({ "sub/a.xml": "" });
  const env = { INIT_CWD: cwd, LAYOUT_TESTER_ROOT: "sub" };
  expect(readSettings(env, "/").root).toBe(path.join(cwd, "sub"));
});

test("wrong values are named", () => {
  const cwd = folderWith({ "a.xml": "" });
  const read = (env: Record<string, string>) => () => readSettings(env, cwd);
  expect(read({ LAYOUT_TESTER_ROOT: "a.xml" })).toThrow(/LAYOUT_TESTER_ROOT/);
  expect(read({ LAYOUT_TESTER_ROOT: "none" })).toThrow(/LAYOUT_TESTER_ROOT/);
  expect(read({ LAYOUT_TESTER_PORT: "65536" })).toThrow(/LAYOUT_TESTER_PORT/);
  expect(read({ LAYOUT_TESTER_OPEN_BROWSER: "no" })).toThrow(
    /LAYOUT_TESTER_OPEN_BROWSER/,
  );
});
