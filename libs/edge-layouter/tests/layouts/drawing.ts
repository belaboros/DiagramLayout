// Draws one diagram with a layout as SVG.
import type {
  LayoutInput,
  LayoutShape,
  Point,
  Routes,
} from "../../src/index.ts";

const MARGIN = 20;

export interface Drawing {
  input: LayoutInput;
  routes: Routes;
  /** Ids of edges to highlight. */
  highlighted: ReadonlySet<string>;
  /** Text for screen readers. */
  label: string;
}

/** Defines the arrowheads; needed once per page. */
export const ARROWHEADS = `<svg width="0" height="0" aria-hidden="true"><defs>${[
  "plain",
  "changed",
]
  .map(
    (kind) =>
      `<marker id="arrow-${kind}" class="${kind}" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1 10 5 0 9z"/></marker>`,
  )
  .join("")}</defs></svg>`;

export function drawDiagram(drawing: Drawing): string {
  const { input, routes, highlighted, label } = drawing;
  const shapes = input.shapes.map((shape) => drawShape(shape, input.shapes));
  const edges = Object.entries(routes).map(([id, route]) =>
    drawEdge(id, route, highlighted.has(id) ? "changed" : "plain"),
  );
  const view = viewOf(input.shapes, Object.values(routes).flat());
  const title = `<title>${escape(label)}</title>`;
  return `<svg viewBox="${view}" role="img">${title}${[...shapes, ...edges].join("\n")}</svg>`;
}

function viewOf(shapes: readonly LayoutShape[], points: Point[]): string {
  const corners = shapes.flatMap(({ x, y, w, h }): Point[] => [
    [x, y],
    [x + w, y + h],
  ]);
  const all = [...corners, ...points];
  const [xs, ys] = [all.map(([x]) => x), all.map(([, y]) => y)];
  const [left, top] = [Math.min(...xs) - MARGIN, Math.min(...ys) - MARGIN];
  const width = Math.max(...xs) + MARGIN - left;
  const height = Math.max(...ys) + MARGIN - top;
  return [left, top, width, height].join(" ");
}

function drawShape(shape: LayoutShape, all: readonly LayoutShape[]): string {
  const { id, x, y, w, h } = shape;
  const isAround = all.some((other) => contains(shape, other));
  const [textX, textY] = isAround ? [x + 8, y + 14] : [x + w / 2, y + h / 2];
  const kind = isAround ? "around" : "single";
  return `<g class="shape ${kind}">${outlineOf(shape)}<text x="${String(textX)}" y="${String(textY)}">${escape(id)}</text></g>`;
}

function contains(outer: LayoutShape, inner: LayoutShape): boolean {
  return (
    outer !== inner &&
    outer.w * outer.h > inner.w * inner.h &&
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

function outlineOf({ x, y, w, h, outline }: LayoutShape): string {
  const [cx, cy] = [x + w / 2, y + h / 2];
  if (w === 0 && h === 0)
    return `<circle cx="${String(cx)}" cy="${String(cy)}" r="2"/>`;
  switch (outline.kind) {
    case "ellipse":
      return `<ellipse cx="${String(cx)}" cy="${String(cy)}" rx="${String(w / 2)}" ry="${String(h / 2)}"/>`;
    case "diamond":
      return `<polygon points="${[cx, y, x + w, cy, cx, y + h, x, cy].join(" ")}"/>`;
    case "rect":
      return roundedBox({ x, y, w, h }, outline.radius);
    case "pill":
      return roundedBox({ x, y, w, h }, Math.min(w, h) / 2);
  }
}

function roundedBox(
  { x, y, w, h }: Pick<LayoutShape, "x" | "y" | "w" | "h">,
  radius: number,
): string {
  return `<rect x="${String(x)}" y="${String(y)}" width="${String(w)}" height="${String(h)}" rx="${String(radius)}"/>`;
}

function drawEdge(id: string, route: Point[], kind: "plain" | "changed") {
  return `<polyline class="edge ${kind}" points="${route.flat().join(" ")}" marker-end="url(#arrow-${kind})"><title>${escape(id)}</title></polyline>`;
}

export function escape(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
}
