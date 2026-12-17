import { onTestFinished } from "vitest";
import { createFolder, removeFolder } from "../folder.ts";

/** A temporary folder with these files (path: text); it goes away after the test. */
export function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = createFolder(files);
  onTestFinished(() => {
    removeFolder(folder);
  });
  return folder;
}
