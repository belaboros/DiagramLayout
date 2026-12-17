// Classes and individuals with the links that start at them. An IRI that is both stays a class.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/reader/classes.ts and individuals.ts at 9c1f0ad
// (Apache 2.0).
import { addLink, addTerm, type Draft } from "./draft.ts";
import { addExpression, addValue } from "./expressions.ts";
import { isBlank, isIri } from "./triples.ts";
import { BUILT_IN_TYPES, V } from "./vocabulary.ts";

/** Adds the links to the parents of a term that are named, and returns them. */
function addParents(
  draft: Draft,
  source: string,
  predicate: string,
  kind: "subclass" | "type",
): string[] {
  const isShown = (iri: string) =>
    kind === "type" ? !BUILT_IN_TYPES.has(iri) : iri !== V.Thing;
  const parents: string[] = [];
  for (const term of draft.triples.objects(source, predicate)) {
    if (!isIri(term)) addExpression(draft, source, term);
    else if (isShown(term.value) && !addValue(draft, source, term)) {
      addLink(draft, { kind, source, predicate, target: term.value });
      parents.push(term.value);
    }
  }
  return parents;
}

export function addClasses(draft: Draft) {
  for (const iri of draft.classes)
    addTerm(
      draft,
      iri,
      "class",
      addParents(draft, iri, V.subClassOf, "subclass"),
    );
}

function isIndividual(draft: Draft, iri: string): boolean {
  const { classes, properties, triples } = draft;
  if (classes.has(iri) || properties.has(iri)) return false;
  const types = triples.typesOf(iri);
  if (types.includes(V.Ontology)) return false;
  return (
    types.some(
      (type) =>
        type === V.NamedIndividual ||
        type === V.Thing ||
        !BUILT_IN_TYPES.has(type),
    ) || triples.objects(iri, V.type).some(isBlank)
  );
}

export function addIndividuals(draft: Draft) {
  const { triples, objectProperties } = draft;
  for (const source of triples.subjects) {
    if (!isIndividual(draft, source)) continue;
    const types = addParents(draft, source, V.type, "type");
    addTerm(draft, source, "individual", types);
    for (const { predicate, object } of triples.about(source))
      if (objectProperties.has(predicate.value) && isIri(object))
        addLink(draft, {
          kind: "assertion",
          source,
          predicate: predicate.value,
          target: object.value,
        });
  }
}
