// The input check. It runs before any route is computed, so invalid input never gives a partial result.
import type {
  LayoutEdge,
  LayoutInput,
  LayoutOptions,
  LayoutShape,
} from "./types.ts";

/** Invalid input. `elementId` is the id of the shape, edge or algorithm, or the name of the option. */
export class LayoutInputError extends Error {
  override name = "LayoutInputError";
  readonly elementId: string;

  constructor(elementId: string, message: string) {
    super(message);
    this.elementId = elementId;
  }
}

function fail(kind: string, id: string, problem: string): never {
  throw new LayoutInputError(id, `${kind} "${id}" ${problem}`);
}

const isSize = (value: number) => Number.isFinite(value) && value >= 0;

/** The elements by id. */
function byId<T extends { id: string }>(
  kind: string,
  elements: readonly T[],
): Map<string, T> {
  const found = new Map<string, T>();
  for (const element of elements) {
    if (found.has(element.id)) fail(kind, element.id, "is there twice");
    found.set(element.id, element);
  }
  return found;
}

function checkShape({ id, x, y, w, h, outline }: LayoutShape): void {
  if (!Number.isFinite(x) || !Number.isFinite(y))
    fail("Shape", id, "has a position that is not a finite number");
  if (!isSize(w) || !isSize(h))
    fail("Shape", id, "has a size that is not a finite number of at least 0");
  if (outline.kind === "rect" && !isSize(outline.radius))
    fail("Shape", id, "has a radius that is not a finite number of at least 0");
}

function checkEdge(edge: LayoutEdge, shapes: ReadonlyMap<string, unknown>) {
  for (const end of ["source", "target"] as const)
    if (!shapes.has(edge[end]))
      fail("Edge", edge.id, `has the missing shape "${edge[end]}" as ${end}`);
  if (!(edge.points ?? []).flat().every(Number.isFinite))
    fail("Edge", edge.id, "has a point that is not a finite number");
  for (const end of [edge.placed?.source, edge.placed?.target])
    if (end && !(end.at >= 0 && end.at <= 1))
      fail("Edge", edge.id, "has an end that is not placed from 0 to 1");
}

export interface CheckedInput {
  shapes: ReadonlyMap<string, LayoutShape>;
  edges: ReadonlyMap<string, LayoutEdge>;
}

/** Throws a `LayoutInputError` for the first problem. */
export function checkInput(input: LayoutInput): CheckedInput {
  const shapes = byId("Shape", input.shapes);
  const edges = byId("Edge", input.edges);
  for (const shape of input.shapes) checkShape(shape);
  for (const edge of input.edges) checkEdge(edge, shapes);
  return { shapes, edges };
}

/** The element with this id; throws a `LayoutInputError` if it is missing. */
export function elementOf<T>(
  kind: "Shape" | "Edge",
  id: string,
  elements: ReadonlyMap<string, T>,
): T {
  return elements.get(id) ?? fail(kind, id, "is missing");
}

export function checkOptions(
  { keep = [], parallelGap = 0 }: LayoutOptions,
  edges: ReadonlyMap<string, LayoutEdge>,
): void {
  if (!isSize(parallelGap))
    fail("Option", "parallelGap", "is not a finite number of at least 0");
  for (const id of keep) {
    const edge = edges.get(id);
    if (!edge) fail("Edge", id, "should be kept but is missing");
    if ((edge.points?.length ?? 0) < 2)
      fail("Edge", id, "should be kept but has no route");
  }
}
