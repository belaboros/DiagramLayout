// Reads the test diagrams and their expected layouts (ADR-1003). Only approve.ts writes expected layouts.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { LayoutInput, LayoutShape, Routes } from "../../src/index.ts";

export const FOLDER = import.meta.dirname;

export interface TestDiagram {
  name: string;
  title: string;
  input: LayoutInput;
  /** Edges that stay as they are, as an application asks for edges inside a frame. */
  keep: string[];
}

interface DiagramFile {
  title: string;
  shapes: LayoutShape[];
  edges: LayoutInput["edges"];
  keep?: string[];
}

export function loadDiagrams(
  folder = FOLDER,
  subfolder = "diagrams",
): TestDiagram[] {
  const files = readdirSync(join(folder, subfolder))
    .filter((file) => file.endsWith(".json"))
    .toSorted((a, b) => (a < b ? -1 : 1));
  return files.map((file) => {
    const text = readFileSync(join(folder, subfolder, file), "utf8");
    const { title, shapes, edges, keep = [] } = JSON.parse(text) as DiagramFile;
    const name = file.replace(/\.json$/, "");
    return { name, title, input: { shapes, edges }, keep };
  });
}

export interface LayoutName {
  name: string;
  algorithm: string;
}

export function expectedFile(
  { name, algorithm }: LayoutName,
  folder = FOLDER,
): string {
  return join(folder, "expected", algorithm, `${name}.json`);
}

export function loadExpected(
  layout: LayoutName,
  folder = FOLDER,
): Routes | undefined {
  const file = expectedFile(layout, folder);
  if (!existsSync(file)) return undefined;
  return JSON.parse(readFileSync(file, "utf8")) as Routes;
}
