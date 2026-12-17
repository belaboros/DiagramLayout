import path from "node:path";
import { deflateRawSync } from "node:zlib";
import { readFolder } from "../folder.ts";

const files = readFolder(path.join(import.meta.dirname, "fixtures"));

/** A file of the folder `fixtures`. The clipboard ones were copied in draw.io 32.8.0 from shapes.drawio. */
export const fixture = (
  name: "shapes.drawio" | "clipboard.txt" | "clipboard.html",
) => files[name] ?? "";

/** A page as draw.io compresses it. */
export const compressed = (xml: string) =>
  deflateRawSync(encodeURIComponent(xml)).toString("base64");

/** The XML of a diagram with these cells in its only layer. */
export const model = (cells: string) =>
  `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel>`;

/** The only page of a file, with its model compressed. */
export function withCompressedPage(file: string): string {
  const start = file.indexOf("<mxGraphModel");
  const end = file.indexOf("</diagram>");
  return (
    file.slice(0, start) + compressed(file.slice(start, end)) + file.slice(end)
  );
}

/** A file with these pages: the name of each, and what its element holds. */
export function pagesFile(
  pages: readonly (readonly [name: string, content: string])[],
): string {
  const diagrams = pages.map(
    ([name, content]) => `<diagram name="${name}">${content}</diagram>`,
  );
  return `<mxfile>${diagrams.join("")}</mxfile>`;
}

interface VertexInput {
  style?: string;
  value?: string;
  /** x, y, width and height, relative to the parent. */
  at?: readonly [number, number, number, number];
  parent?: string;
  more?: string;
}

const escaped = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll("\n", "&#10;");

export function vertex(id: string, input: VertexInput = {}): string {
  const { style = "", value = "", at = [0, 0, 100, 50], parent = "1" } = input;
  const [x, y, w, h] = at;
  return `<mxCell id="${id}" value="${escaped(value)}" style="${escaped(style)}" vertex="1" parent="${parent}" ${input.more ?? ""}><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(w)}" height="${String(h)}" as="geometry"/></mxCell>`;
}

interface EdgeInput {
  style?: string;
  value?: string;
  parent?: string;
  bends?: readonly (readonly [number, number])[];
  /** Attributes of the geometry, for example the place of the label. */
  geometry?: string;
  more?: string;
}

/** `ends` is the source and the target, `"a b"`; `"a -"` has no target. */
export function edge(id: string, ends: string, input: EdgeInput = {}): string {
  const { style = "", value = "", parent = "1", bends = [] } = input;
  const [source, target] = ends.split(" ");
  const attributes = Object.entries({ source, target })
    .filter(([, end]) => end !== "-")
    .map(([name, end]) => `${name}="${end ?? ""}"`);
  const points = bends.map(
    ([x, y]) => `<mxPoint x="${String(x)}" y="${String(y)}"/>`,
  );
  return `<mxCell id="${id}" value="${escaped(value)}" style="${escaped(style)}" edge="1" parent="${parent}" ${attributes.join(" ")} ${input.more ?? ""}><mxGeometry relative="1" ${input.geometry ?? ""} as="geometry"><Array as="points">${points.join("")}</Array></mxGeometry></mxCell>`;
}
