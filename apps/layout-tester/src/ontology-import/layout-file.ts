// The text of an ontology layout file, versions 1 to 7, and what each version can hold: 1 shapes and edges,
// 2 boxes of frames, 3 members, 4 crossing grids, 5 headings in grids, 6 placed ends, 7 settings of the old
// editor that are ignored (FR-11). What a version can't hold yet is ignored in it.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/codec/layout-file.ts and grid-entries.ts at
// 9c1f0ad (Apache 2.0).
import type { Box } from "@diagram-layout/diagram-editor";
import type { PlacedEnd, Point, Side } from "@diagram-layout/edge-layouter";
import {
  asBox,
  asNumber,
  asObject,
  asTexts,
  type JsonObject,
} from "./checks.ts";

export interface FrameEntry {
  box: Box;
  /** The frame was made at the level of this file. */
  made: boolean;
  /** The members that the level of this file adds. */
  members: readonly string[];
}

export interface GridAxis {
  class: string;
  /** Bars in an order that the user chose. */
  order?: readonly string[];
}

export interface GridChoice {
  columns: GridAxis;
  rows: GridAxis;
  /** The two classes are headings in the grid. */
  classShapes?: true;
}

interface GridEntry {
  box: Box;
  /** Everything in the grid: columns, rows and headings. */
  bars: readonly string[];
  /** Only in the file of the level at which the grid was made. */
  choice?: GridChoice;
}

interface RouteEntry {
  points: readonly Point[];
  label?: { dx: number; dy: number };
  placed?: { source?: PlacedEnd; target?: PlacedEnd };
}

/** All by the IRI of the shape, or by the key of the edge. */
export interface LayoutFile {
  version: number;
  nodes: ReadonlyMap<string, Box>;
  frames: ReadonlyMap<string, FrameEntry>;
  grids: ReadonlyMap<string, GridEntry>;
  edges: ReadonlyMap<string, RouteEntry>;
}

const FORMAT = "ontology-diagram-editor/layout";
const NEWEST_VERSION = 7;
const SIDES: readonly Side[] = ["top", "right", "bottom", "left"];

function asFrame(value: unknown): FrameEntry | undefined {
  const [box, json] = [asBox(value), asObject(value)];
  const { made = false, members = [] } = json ?? {};
  const list = asTexts(members);
  return box && list && typeof made === "boolean"
    ? { box, made, members: list }
    : undefined;
}

function asFrameBox(value: unknown): FrameEntry | undefined {
  const box = asBox(value);
  return box && { box, made: false, members: [] };
}

function asAxis(value: unknown): GridAxis | undefined {
  const { class: name, order } = asObject(value) ?? {};
  if (typeof name !== "string") return undefined;
  if (order === undefined) return { class: name };
  const list = asTexts(order);
  return list && { class: name, order: list };
}

function asGrid(value: unknown): GridEntry | undefined {
  const [box, json] = [asBox(value), asObject(value)];
  const bars = asTexts(json?.["bars"]);
  if (!box || !json || !bars) return undefined;
  if (json["columns"] === undefined && json["rows"] === undefined)
    return { box, bars };
  const [columns, rows] = [asAxis(json["columns"]), asAxis(json["rows"])];
  if (!columns || !rows) return undefined;
  const choice: GridChoice = { columns, rows };
  if (json["classShapes"] === true) choice.classShapes = true;
  return { box, bars, choice };
}

function asGridWithoutHeadings(value: unknown): GridEntry | undefined {
  const grid = asGrid(value);
  if (grid?.choice) delete grid.choice.classShapes;
  return grid;
}

function asPoint(value: unknown): Point | undefined {
  if (!Array.isArray(value) || value.length !== 2) return undefined;
  const [x, y] = value.map(asNumber);
  return x === undefined || y === undefined ? undefined : [x, y];
}

function asOffset(value: unknown): RouteEntry["label"] {
  const json = asObject(value);
  const [dx, dy] = [asNumber(json?.["dx"]), asNumber(json?.["dy"])];
  return dx === undefined || dy === undefined ? undefined : { dx, dy };
}

function asRoute(value: unknown): RouteEntry | undefined {
  const { points, label } = asObject(value) ?? {};
  if (!Array.isArray(points) || points.length < 2) return undefined;
  const known = points.map(asPoint).filter((point) => point !== undefined);
  if (known.length < points.length) return undefined;
  if (label === undefined) return { points: known };
  const offset = asOffset(label);
  return offset && { points: known, label: offset };
}

function asPlacedEnd(value: unknown): PlacedEnd | undefined {
  const json = asObject(value);
  const side = SIDES.find((one) => one === json?.["side"]);
  const at = asNumber(json?.["at"]);
  if (!side || at === undefined || at < 0 || at > 1) return undefined;
  return { side, at };
}

function asRouteWithEnds(value: unknown): RouteEntry | undefined {
  const route = asRoute(value);
  const stored = asObject(value)?.["placed"];
  if (!route || stored === undefined) return route;
  const ends = asObject(stored);
  if (!ends) return undefined;
  const placed: NonNullable<RouteEntry["placed"]> = {};
  for (const which of ["source", "target"] as const) {
    if (ends[which] === undefined) continue;
    const end = asPlacedEnd(ends[which]);
    if (!end) return undefined;
    placed[which] = end;
  }
  return { ...route, placed };
}

/** The entries of a section. Fails with the name of the first one that isn't as expected. */
function section<T>(
  json: JsonObject,
  name: string,
  convert: (value: unknown) => T | undefined,
): Map<string, T> {
  const stored = asObject(json[name]);
  if (!stored) throw new Error(`The layout file has no section "${name}"`);
  const entries = Object.entries(stored).map(([key, value]): [string, T] => {
    const entry = convert(value);
    if (entry === undefined)
      throw new Error(`The layout file has an invalid entry: ${key}`);
    return [key, entry];
  });
  return new Map(entries);
}

function parseJson(text: string): JsonObject {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("The layout file is not valid JSON");
  }
  const json = asObject(value);
  if (json?.["format"] !== FORMAT)
    throw new Error("The file is not an ontology layout");
  return json;
}

/**
 * Settles what only a hand edit can cause: a shape that is stored as a frame and as a grid is a frame, and a
 * bar that has an entry of its own isn't in the grid.
 */
function withoutDoubles(file: LayoutFile): LayoutFile {
  const { nodes, frames, grids } = file;
  for (const key of [...frames.keys(), ...grids.keys()])
    if (nodes.has(key))
      throw new Error(`The layout file has two entries for ${key}`);
  const isFree = (key: string) =>
    !nodes.has(key) && !frames.has(key) && !grids.has(key);
  const cleaned = [...grids]
    .filter(([key]) => !frames.has(key))
    .map(([key, grid]) => {
      const bars = [...new Set(grid.bars)].filter(isFree);
      return [key, { ...grid, bars }] as const;
    });
  return { ...file, grids: new Map(cleaned) };
}

/** Fails with a reason if the text isn't a layout file that can be read. */
export function parseLayoutFile(text: string): LayoutFile {
  const json = parseJson(text);
  const version = asNumber(json["version"]) ?? 0;
  if (!Number.isInteger(version) || version < 1 || version > NEWEST_VERSION)
    throw new Error(
      `The layout file has the unknown version ${String(json["version"])}`,
    );
  const since = <T>(
    first: number,
    name: string,
    convert: (value: unknown) => T | undefined,
  ) => (version >= first ? section(json, name, convert) : new Map<string, T>());
  return withoutDoubles({
    version,
    nodes: section(json, "nodes", asBox),
    frames: since(2, "frames", version === 2 ? asFrameBox : asFrame),
    grids: since(4, "grids", version === 4 ? asGridWithoutHeadings : asGrid),
    edges: section(json, "edges", version >= 6 ? asRouteWithEnds : asRoute),
  });
}
