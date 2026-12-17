// Read-only access to one folder: a path is relative to it and has to lie inside it, also after following
// symbolic links. This is the only file of the app that reads files.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/server/sandbox.ts at 9c1f0ad (Apache 2.0).
import { realpathSync, statSync } from "node:fs";
import { readdir, readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { RequestError } from "./request-error.ts";

export interface FolderEntry {
  name: string;
  isFolder: boolean;
}

export interface Sandbox {
  /** The real path of the folder. */
  root: string;
  /** Folders and files by name, without hidden ones and links that leave the folder. */
  list: (folder: string) => Promise<FolderEntry[]>;
  read: (file: string) => Promise<Buffer>;
}

export const isFolder = (folder: string): boolean =>
  statSync(folder, { throwIfNoEntry: false })?.isDirectory() ?? false;

const isInside = (root: string, absolute: string) => {
  const relative = path.relative(root, absolute);
  return relative !== ".." && !relative.startsWith(`..${path.sep}`);
};

const outside = () => new RequestError(403, "Path outside the start folder");

const isMissing = (error: unknown) =>
  error instanceof Error &&
  "code" in error &&
  (error.code === "ENOENT" || error.code === "ENOTDIR");

async function realPathIn(root: string, relative: string): Promise<string> {
  if (relative.includes("\0")) throw new RequestError(400, "Invalid path");
  if (path.isAbsolute(relative)) throw outside();
  const joined = path.resolve(root, relative);
  if (!isInside(root, joined)) throw outside();
  const real = await realpath(joined).catch((error: unknown) => {
    throw isMissing(error) ? new RequestError(404, "Not found") : error;
  });
  if (!isInside(root, real)) throw outside();
  return real;
}

/** Undefined for what can't be opened: a link that is broken or leaves the folder, a socket and the like. */
async function entryIn(
  root: string,
  folder: string,
  name: string,
): Promise<FolderEntry | undefined> {
  try {
    const info = await stat(await realPathIn(root, path.join(folder, name)));
    const isFolder = info.isDirectory();
    return isFolder || info.isFile() ? { name, isFolder } : undefined;
  } catch {
    return undefined;
  }
}

/** Throws if the folder doesn't exist. */
export function openSandbox(folder: string): Sandbox {
  const root = realpathSync(folder);
  return {
    root,
    list: async (relative) => {
      const real = await realPathIn(root, relative);
      if (!(await stat(real)).isDirectory())
        throw new RequestError(400, "Not a folder");
      const names = (await readdir(real)).filter((n) => !n.startsWith("."));
      const entries = await Promise.all(
        names.map((name) => entryIn(root, relative, name)),
      );
      return entries
        .filter((entry) => entry !== undefined)
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    read: async (relative) => {
      const real = await realPathIn(root, relative);
      if (!(await stat(real)).isFile())
        throw new RequestError(400, "Not a file");
      return readFile(real);
    },
  };
}
