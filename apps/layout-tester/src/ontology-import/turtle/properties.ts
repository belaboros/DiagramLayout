// A link for an object property, from each class of its domain to each class of its range. A domain or range is a
// named class or a union of them; if it is anything else, the property has no links.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/reader/properties.ts and class-values.ts at
// 9c1f0ad (Apache 2.0).
import type { Term } from "n3";
import { addLink, type Draft } from "./draft.ts";
import { idOf, isBlank, isIri, readList, type Triples } from "./triples.ts";
import { CLASS_TYPES, OWL, V } from "./vocabulary.ts";

function isPlainUnion({ about, objects }: Triples, id: string): boolean {
  const isOther = (predicate: string) =>
    predicate.startsWith(OWL) && predicate !== V.unionOf;
  return (
    !about(id).some((quad) => isOther(quad.predicate.value)) &&
    objects(id, V.type).every(({ value }) => CLASS_TYPES.has(value))
  );
}

/** The classes that a domain or range names; none if it can't be drawn. */
function classesIn(triples: Triples, term: Term): string[] {
  if (isIri(term)) return [term.value];
  const id = idOf(term);
  if (!isBlank(term) || !isPlainUnion(triples, id)) return [];
  const head = triples.single(id, V.unionOf);
  const list = head && readList(triples, head);
  return list?.isComplete ? list.iris : [];
}

function classesOf(
  triples: Triples,
  property: string,
  predicate: string,
): string[] {
  const values = triples
    .objects(property, predicate)
    .map((term) => classesIn(triples, term));
  const isDrawable = values.every((classes) => classes.length > 0);
  return isDrawable ? [...new Set(values.flat())] : [];
}

export function addProperties(draft: Draft) {
  const { triples, objectProperties } = draft;
  for (const predicate of objectProperties) {
    const targets = classesOf(triples, predicate, V.range);
    for (const source of classesOf(triples, predicate, V.domain))
      for (const target of targets)
        addLink(draft, { kind: "property", source, predicate, target });
  }
}
