import path from "node:path";
import { expect, test } from "vitest";
import { openSandbox } from "../../src/server/sandbox.ts";
import { link } from "../folder.ts";
import { folderWith } from "./support.ts";

const outside = () => folderWith({ "secret.xml": "secret" });

test("a file in the folder and in a subfolder is read", async () => {
  const sandbox = openSandbox(folderWith({ "a.xml": "A", "sub/b.xml": "B" }));
  expect((await sandbox.read("a.xml")).toString()).toBe("A");
  expect((await sandbox.read("sub/b.xml")).toString()).toBe("B");
  expect((await sandbox.read("sub/../a.xml")).toString()).toBe("A");
});

test.each(["../x.xml", "sub/../../x.xml", "/etc/hosts", "..", "/"])(
  "a path outside the folder is refused: %s (AC-10)",
  async (name) => {
    const sandbox = openSandbox(folderWith({ "sub/a.xml": "A" }));
    await expect(sandbox.read(name)).rejects.toMatchObject({ status: 403 });
    await expect(sandbox.list(name)).rejects.toMatchObject({ status: 403 });
  },
);

test("a folder whose name starts like the start folder is outside (AC-10)", async () => {
  const parent = folderWith({ "start/a.xml": "A", "start-2/b.xml": "B" });
  const sandbox = openSandbox(path.join(parent, "start"));
  await expect(sandbox.read("../start-2/b.xml")).rejects.toMatchObject({
    status: 403,
  });
});

test("symbolic links that leave the folder are refused and not listed (AC-10)", async () => {
  const other = outside();
  const folder = folderWith({ "a.xml": "A" });
  link(folder, "file.xml", path.join(other, "secret.xml"));
  link(folder, "folder", other);
  link(folder, "broken.xml", path.join(other, "missing.xml"));
  link(folder, "inside.xml", path.join(folder, "a.xml"));
  const sandbox = openSandbox(folder);
  for (const name of ["file.xml", "folder/secret.xml"])
    await expect(sandbox.read(name)).rejects.toMatchObject({ status: 403 });
  await expect(sandbox.list("folder")).rejects.toMatchObject({ status: 403 });
  expect(await sandbox.list("")).toEqual([
    { name: "a.xml", isFolder: false },
    { name: "inside.xml", isFolder: false },
  ]);
  expect((await sandbox.read("inside.xml")).toString()).toBe("A");
});

test("a missing file, a folder read as a file and an invalid name have their own answers", async () => {
  const sandbox = openSandbox(folderWith({ "sub/a.xml": "A" }));
  await expect(sandbox.read("b.xml")).rejects.toMatchObject({ status: 404 });
  await expect(sandbox.read("sub/a.xml/b.xml")).rejects.toMatchObject({
    status: 404,
  });
  await expect(sandbox.read("sub")).rejects.toMatchObject({ status: 400 });
  await expect(sandbox.list("sub/a.xml")).rejects.toMatchObject({
    status: 400,
  });
  await expect(sandbox.read("a\0.xml")).rejects.toMatchObject({ status: 400 });
});

test("hidden files and folders are not listed", async () => {
  const sandbox = openSandbox(
    folderWith({ ".git/a.xml": "", ".b.xml": "", "c/d.xml": "" }),
  );
  expect(await sandbox.list("")).toEqual([{ name: "c", isFolder: true }]);
});

test("the root of the file system can be the start folder", async () => {
  const folder = folderWith({ "a.xml": "A" });
  const sandbox = openSandbox("/");
  const name = path.relative("/", path.join(folder, "a.xml"));
  expect((await sandbox.read(name)).toString()).toBe("A");
});
