import path from "node:path";
import type {
  OntologyFiles,
  TextMeasurer,
} from "../../src/ontology-import/index.ts";
import { readFolder } from "../folder.ts";

/** The same width in every environment; the expected files were made with it too. */
export const measure: TextMeasurer = (text, { size }) =>
  text.length * size * 0.6;

export const TURTLE = "ontology.owl.ttl";
export const layoutName = (level: number) => `${TURTLE}.L${String(level)}.json`;

/** The files of one ontology by name, from committed versions of OntologyTools. */
export const fixture = (name: string) =>
  readFolder(path.join(import.meta.dirname, "fixtures", name));

/** What the server answers when the layout file of this level is opened. */
export function filesOf(
  texts: Readonly<Record<string, string>>,
  level: OntologyFiles["level"],
) {
  const companion = (name: string) => {
    const text = texts[name];
    return text === undefined ? { name, problem: "Not found" } : { name, text };
  };
  return {
    text: texts[layoutName(level)] ?? "",
    level,
    turtle: companion(TURTLE),
    lowerLevels: [1, 2, 3]
      .filter((lower) => lower < level)
      .map((lower) => companion(layoutName(lower))),
  } satisfies OntologyFiles;
}

export const IRI = "http://example.org/a#";

/** `key("some", "a", "uses", "b")` is the key of an edge in a layout file. */
export const key = (
  kind: string,
  source: string,
  name: string,
  target: string,
) => `${kind} ${IRI}${source} ${IRI}${name} ${IRI}${target}`;

export const box = (x: number, y: number, w = 150, h = 50) => ({ x, y, w, h });

/** The text of a layout file, with all sections that its version has. */
export const layoutText = (version: number, sections: object = {}) =>
  JSON.stringify({
    format: "ontology-diagram-editor/layout",
    version,
    nodes: {},
    ...(version >= 2 ? { frames: {} } : {}),
    ...(version >= 4 ? { grids: {} } : {}),
    edges: {},
    ...sections,
  });

const PREFIXES = `@prefix : <${IRI}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
`;

export const turtle = (statements: string) => PREFIXES + statements;
