// Restrictions as links: `some` and `only` with a named property and class, and `value` with a named property and
// value. Of the last kind only those with a level of their own are drawn. Other class expressions give no link.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/reader/restrictions.ts and has-value.ts at
// 9c1f0ad (Apache 2.0).
import type { Term } from "n3";
import { lastPart } from "../ontology.ts";
import { addLink, type Draft } from "./draft.ts";
import { DEFAULT_LEVEL, lowest, statedLevels } from "./levels.ts";
import { idOf, isBlank, isIri, type Triples } from "./triples.ts";
import { OWL, V } from "./vocabulary.ts";

const FILLERS = [
  { predicate: V.someValuesFrom, kind: "some" },
  { predicate: V.allValuesFrom, kind: "only" },
] as const;

const isRestriction = ({ typesOf }: Triples, id: string) =>
  typesOf(id).includes(V.Restriction);

/** Adds a link for `some` or `only`; false if the restriction is another one. */
function addFiller(draft: Draft, source: string, id: string): boolean {
  const { triples } = draft;
  const known: ReadonlySet<string> = new Set([
    V.type,
    V.onProperty,
    ...FILLERS.map(({ predicate }) => predicate),
  ]);
  // `drawAs` was a hint for an older version of the diagram editor.
  const isKnown = (predicate: string) =>
    known.has(predicate) || lastPart(predicate) === "drawAs";
  if (!triples.about(id).every((quad) => isKnown(quad.predicate.value)))
    return false;
  const property = triples.single(id, V.onProperty);
  const [filler, ...others] = FILLERS.flatMap(({ predicate, kind }) =>
    triples.objects(id, predicate).map((target) => ({ kind, target })),
  );
  if (!property || !isIri(property) || others.length > 0) return false;
  if (!filler || !isIri(filler.target)) return false;
  const { kind, target } = filler;
  addLink(draft, {
    kind,
    source,
    predicate: property.value,
    target: target.value,
  });
  return true;
}

/** Adds a link for a restriction to one value, if it has a level; false if the term is something else. */
export function addValue(draft: Draft, source: string, term: Term): boolean {
  const { triples, objectProperties } = draft;
  const id = idOf(term);
  if (!isRestriction(triples, id)) return false;
  const allowed: ReadonlySet<string> = new Set([V.onProperty, V.hasValue]);
  const isOther = (predicate: string) =>
    predicate.startsWith(OWL) && !allowed.has(predicate);
  if (triples.about(id).some((quad) => isOther(quad.predicate.value)))
    return false;
  const property = triples.single(id, V.onProperty);
  const value = triples.single(id, V.hasValue);
  if (!property || !objectProperties.has(idOf(property))) return false;
  if (!value || !isIri(value)) return false;
  const levels = statedLevels(triples, id);
  const level = lowest(levels.map((one) => one ?? DEFAULT_LEVEL));
  const predicate = property.value;
  const target = value.value;
  if (level !== undefined)
    addLink(draft, { kind: "value", source, predicate, target }, level);
  return true;
}

/** Adds a link for a class expression that says something about `source`, if it can be drawn. */
export function addExpression(draft: Draft, source: string, expression: Term) {
  const id = idOf(expression);
  if (!isBlank(expression) || !isRestriction(draft.triples, id)) return;
  if (!addFiller(draft, source, id)) addValue(draft, source, expression);
}
