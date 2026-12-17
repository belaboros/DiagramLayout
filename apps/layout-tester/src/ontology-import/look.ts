// What each shape and edge of the file looks like, and which of them the Turtle file doesn't describe.
import type {
  DiagramEdge,
  DiagramShape,
  TextLine,
} from "@diagram-layout/diagram-editor";
import {
  BAR_STYLES,
  DASHES,
  EDGE,
  FRAME_STYLES,
  SHAPE_STYLES,
  type Style,
} from "./guide.ts";
import { lastPart, type Ontology, type Term } from "./ontology.ts";

type Looks = Pick<DiagramShape, "outline" | "look" | "lines">;

export const nameOf = ({ terms }: Ontology, iri: string): string =>
  terms.get(iri)?.label ?? lastPart(iri);

const dressed = (
  { outline, look, text }: Style,
  lines: readonly string[],
): Looks => ({
  outline,
  look,
  lines: lines.map((line, i): TextLine => {
    const [first, second] = text;
    return { text: line, ...(i === 0 ? first : second) };
  }),
});

/** The line below the name of a plain shape. */
function detailOf({ kind, parents }: Term): string[] {
  if (kind === "external") return [];
  if (parents.length === 0) return [kind];
  const sign = kind === "class" ? "⊑" : "a";
  return [`${sign} ${parents.join(", ")}`];
}

/** The line below the name of a frame or grid. */
function frameDetailOf({ kind, parents }: Term): string {
  if (kind !== "individual") return "class";
  return parents.length > 0 ? parents.join(", ") : "individual";
}

export function plainLook(ontology: Ontology, iri: string): Looks {
  const term = ontology.terms.get(iri);
  const details = term ? detailOf(term) : [];
  const style = SHAPE_STYLES[term?.kind ?? "neutral"];
  return dressed(style, [nameOf(ontology, iri), ...details]);
}

export function frameLook(ontology: Ontology, iri: string): Looks {
  const term = ontology.terms.get(iri);
  const details = term ? [frameDetailOf(term)] : [];
  const style = FRAME_STYLES[term?.kind ?? "neutral"];
  return dressed(style, [nameOf(ontology, iri), ...details]);
}

export function barLook(
  ontology: Ontology,
  iri: string,
  direction: "column" | "row",
): Looks {
  const kind = ontology.terms.has(iri) ? direction : "neutral";
  return dressed(BAR_STYLES[kind], [nameOf(ontology, iri)]);
}

/** The key of an edge is "<kind> <source> <property> <target>"; undefined for any other text. */
export function partsOfKey(
  key: string,
): { source: string; predicate: string; target: string } | undefined {
  const [kind, source, predicate, target, ...more] = key.split(" ");
  if (!kind || !source || !predicate || !target) return undefined;
  return more.length > 0 ? undefined : { source, predicate, target };
}

/** The label of an edge; empty if it has none. */
export const labelOf = ({ links }: Ontology, key: string): string =>
  links.get(key)?.label ?? lastPart(partsOfKey(key)?.predicate ?? key);

export function edgeLook(
  ontology: Ontology,
  key: string,
  source: Pick<DiagramShape, "look">,
): DiagramEdge["look"] {
  const link = ontology.links.get(key);
  const dash = link && DASHES[link.kind];
  return {
    stroke: (link && source.look.stroke) ?? EDGE.neutral,
    strokeWidth: EDGE.strokeWidth,
    ...(dash ? { dash } : {}),
    start: "none",
    end: link?.kind === "subclass" ? "hollow-triangle" : "triangle",
  };
}
