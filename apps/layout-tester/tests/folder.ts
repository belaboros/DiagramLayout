// Start folders in a temporary place, for the unit tests of the server and the end-to-end tests, and test files.
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** A new folder with these files (path: text). */
export function createFolder(files: Readonly<Record<string, string>>): string {
  const folder = realpathSync(mkdtempSync(path.join(tmpdir(), "tester-")));
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(folder, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  return folder;
}

export const removeFolder = (folder: string) => {
  rmSync(folder, { recursive: true, force: true });
};

export const link = (folder: string, name: string, target: string) => {
  symlinkSync(target, path.join(folder, name));
};

/** The files directly in a folder (name: text). */
export const readFolder = (folder: string): Record<string, string> =>
  Object.fromEntries(
    readdirSync(folder).map((name) => [
      name,
      readFileSync(path.join(folder, name), "utf8"),
    ]),
  );

/** Everything in a folder, at any depth, with the content of each file and when it was changed. */
export const stateOfFolder = (folder: string) =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .toSorted((a, b) => a.localeCompare(b))
    .map((name) => {
      const file = path.join(folder, name);
      const stats = statSync(file);
      const text = stats.isFile() ? readFileSync(file, "utf8") : "";
      return { name, changed: stats.mtimeMs, text };
    });
