// The level of detail of an element: the value of any property with the name `level`, from 1 to 4.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/reader/levels.ts at 9c1f0ad (Apache 2.0).
import type { Term } from "n3";
import { lastPart, type Level } from "../ontology.ts";
import type { Triples } from "./triples.ts";

/** The level of an element that says nothing about it. */
export const DEFAULT_LEVEL: Level = 4;

const XSD = "http://www.w3.org/2001/XMLSchema#";
/** "3" without a type counts too; "3"@en doesn't. */
const NUMBER_TYPE =
  /^(string|(non)?(positive|negative)?integer|(unsigned)?(int|long|short|byte))$/i;

function levelIn(term: Term): Level | undefined {
  if (term.termType !== "Literal") return undefined;
  const { value, datatype } = term;
  const type = datatype.value;
  const isNumber =
    type.startsWith(XSD) && NUMBER_TYPE.test(type.slice(XSD.length));
  if (!isNumber || !/^[+-]?\d+$/.test(value.trim())) return undefined;
  return Math.min(4, Math.max(1, Number(value))) as Level;
}

export const lowest = (levels: readonly Level[]): Level | undefined =>
  levels.length > 0 ? (Math.min(...levels) as Level) : undefined;

/** Each level that is stated about an element; undefined for a value that is none. */
export const statedLevels = (
  triples: Triples,
  id: string,
): (Level | undefined)[] =>
  triples
    .about(id)
    .filter(({ predicate }) => lastPart(predicate.value) === "level")
    .map(({ object }) => levelIn(object));

/** The lowest valid level of an element. */
export const levelOf = (triples: Triples, id: string): Level | undefined =>
  lowest(statedLevels(triples, id).filter((level) => level !== undefined));
